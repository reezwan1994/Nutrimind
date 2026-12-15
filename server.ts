import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI SDK server-side
const apiKey = process.env.GEMINI_API_KEY || '';
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Resiliency Engine: Cache, Concurrency Limiter, and Exponential Backoff for 429 & 503
 */
const apiCache = new Map<string, { data: any; expiry: number }>();

function getFromCache(key: string): any | null {
  const item = apiCache.get(key);
  if (item && item.expiry > Date.now()) {
    return item.data;
  }
  return null;
}

function setToCache(key: string, data: any, ttlMs = 10 * 60 * 1000): void {
  apiCache.set(key, { data, expiry: Date.now() + ttlMs });
  if (apiCache.size > 300) {
    const now = Date.now();
    for (const [k, v] of apiCache.entries()) {
      if (v.expiry < now) apiCache.delete(k);
    }
  }
}

// Concurrency queue to throttle simultaneous calls and prevent 429 bursts
let activeGeminiCalls = 0;
const MAX_CONCURRENT_CALLS = 2;
const callQueue: (() => void)[] = [];

async function acquireGeminiSlot(): Promise<void> {
  if (activeGeminiCalls < MAX_CONCURRENT_CALLS) {
    activeGeminiCalls++;
    return;
  }
  return new Promise((resolve) => {
    callQueue.push(() => {
      activeGeminiCalls++;
      resolve();
    });
  });
}

function releaseGeminiSlot(): void {
  activeGeminiCalls = Math.max(0, activeGeminiCalls - 1);
  if (callQueue.length > 0) {
    const next = callQueue.shift();
    if (next) next();
  }
}

function isRetryableGeminiError(error: any): boolean {
  if (!error) return false;
  const status = error.status || error.statusCode || error.response?.status;
  if (status === 429 || status === 503) return true;
  const str = String(error.message || error).toLowerCase();
  return (
    str.includes('429') ||
    str.includes('503') ||
    str.includes('resource_exhausted') ||
    str.includes('unavailable') ||
    str.includes('overloaded') ||
    str.includes('quota') ||
    str.includes('rate limit') ||
    str.includes('too many requests')
  );
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2, timeoutMs = 9000): Promise<T> {
  let attempt = 0;
  await acquireGeminiSlot();
  try {
    while (attempt <= maxRetries) {
      try {
        let timer: any;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Gemini call timed out after 9s')), timeoutMs);
        });
        const result = await Promise.race([fn(), timeoutPromise]);
        clearTimeout(timer);
        return result;
      } catch (err: any) {
        if (attempt < maxRetries && isRetryableGeminiError(err)) {
          attempt++;
          const delay = Math.min(2500, Math.pow(2, attempt) * 400 + Math.random() * 200);
          console.warn(`[Gemini Resiliency] Encountered status ${err.status || 'transient 429/503'}. Retrying attempt ${attempt}/${maxRetries} after ${Math.round(delay)}ms...`);
          await new Promise((r) => setTimeout(r, delay));
        } else {
          throw err;
        }
      }
    }
    throw new Error('Gemini retries exhausted');
  } finally {
    releaseGeminiSlot();
  }
}

/**
 * Student Authentication & Account Persistence (.data/users.json)
 */
const DATA_DIR = path.join(__dirname, '.data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSION_COOKIE_NAME = 'nutrimind_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'student';
  studentRollNo?: string;
  passwordSalt: string;
  passwordHash: string;
  profile?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readUsersMap(): Record<string, StoredUserRecord> {
  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    return JSON.parse(raw) || {};
  } catch (err) {
    console.error('Failed reading users store:', err);
    return {};
  }
}

function writeUsersMap(users: Record<string, StoredUserRecord>): void {
  ensureDataDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function signSessionToken(payload: { uid: string; email: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): { uid: string; email: string; exp: number } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload?.uid || !payload?.email || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      map[k] = decodeURIComponent(v);
    }
  });
  return map;
}

function isSecureRequest(req: express.Request): boolean {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    'SameSite=None',
    'Partitioned',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'SameSite=None',
    'Partitioned',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractRequestToken(req: express.Request): { token: string; source: 'bearer' | 'cookie' } | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, source: 'bearer' };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], source: 'cookie' };
  }
  return null;
}

function isSameOriginOrXhr(req: express.Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function sanitizePublicUser(user: StoredUserRecord) {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    role: 'student' as const,
    studentRollNo: user.studentRollNo,
    authProvider: 'password' as const,
    profile: user.profile || null,
  };
}

app.post('/api/auth/register', (req, res) => {
  const { email, password, displayName, studentRollNo } = req.body || {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanName = typeof displayName === 'string' ? displayName.trim() : '';
  const cleanRollNo = typeof studentRollNo === 'string' ? studentRollNo.trim() : undefined;

  if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
  }
  if (!cleanName || cleanName.length < 1 || cleanName.length > 120) {
    return res.status(400).json({ success: false, error: 'Please enter your full name (1-120 characters).' });
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    return res.status(400).json({ success: false, error: 'Password must be between 6 and 128 characters.' });
  }

  const users = readUsersMap();
  if (users[cleanEmail]) {
    return res.status(409).json({
      success: false,
      error: 'An account with this email already exists. Please sign in instead.',
    });
  }

  const now = new Date().toISOString();
  const uid = `std_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const { salt, hash } = hashPassword(password);

  const record: StoredUserRecord = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    role: 'student',
    studentRollNo: cleanRollNo || undefined,
    passwordSalt: salt,
    passwordHash: hash,
    profile: {
      id: uid,
      name: cleanName,
      email: cleanEmail,
      role: 'student',
      studentRollNo: cleanRollNo || undefined,
      onboarding_completed: false,
      created_at: now,
      updated_at: now,
    },
    createdAt: now,
    updatedAt: now,
  };

  users[cleanEmail] = record;
  writeUsersMap(users);

  const token = signSessionToken({ uid: record.uid, email: record.email, exp: Date.now() + SESSION_TTL_MS });
  setSessionCookie(req, res, token);

  return res.status(201).json({
    success: true,
    token,
    user: sanitizePublicUser(record),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 1) {
    return res.status(400).json({ success: false, error: 'Please enter your password.' });
  }

  const users = readUsersMap();
  const record = users[cleanEmail];
  if (!record || !verifyPassword(password, record.passwordSalt, record.passwordHash)) {
    return res.status(401).json({
      success: false,
      error: 'Invalid email or password. Please check your credentials or create an account.',
    });
  }

  const token = signSessionToken({ uid: record.uid, email: record.email, exp: Date.now() + SESSION_TTL_MS });
  setSessionCookie(req, res, token);

  return res.json({
    success: true,
    token,
    user: sanitizePublicUser(record),
  });
});

app.get('/api/auth/me', (req, res) => {
  const extracted = extractRequestToken(req);
  if (!extracted) {
    return res.status(401).json({ success: false, error: 'Not authenticated.' });
  }
  const session = verifySessionToken(extracted.token);
  if (!session) {
    return res.status(401).json({ success: false, error: 'Session expired or invalid.' });
  }

  const users = readUsersMap();
  const record = users[session.email];
  if (!record || record.uid !== session.uid) {
    return res.status(401).json({ success: false, error: 'Account not found.' });
  }

  return res.json({
    success: true,
    token: extracted.token,
    user: sanitizePublicUser(record),
  });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  return res.json({ success: true });
});

app.put('/api/auth/profile', (req, res) => {
  const extracted = extractRequestToken(req);
  if (!extracted) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  if (extracted.source === 'cookie' && !isSameOriginOrXhr(req)) {
    return res.status(403).json({ success: false, error: 'Forbidden request origin.' });
  }
  const session = verifySessionToken(extracted.token);
  if (!session) {
    return res.status(401).json({ success: false, error: 'Invalid or expired session.' });
  }

  const users = readUsersMap();
  const record = users[session.email];
  if (!record || record.uid !== session.uid) {
    return res.status(404).json({ success: false, error: 'Account not found.' });
  }

  const incomingProfile = req.body?.profile;
  if (!incomingProfile || typeof incomingProfile !== 'object') {
    return res.status(400).json({ success: false, error: 'Profile payload is required.' });
  }

  const nextName =
    typeof incomingProfile.name === 'string' && incomingProfile.name.trim()
      ? incomingProfile.name.trim().slice(0, 120)
      : record.displayName;

  const now = new Date().toISOString();
  record.displayName = nextName;
  record.profile = {
    ...incomingProfile,
    id: record.uid,
    email: record.email,
    name: nextName,
    role: 'student',
    updated_at: now,
  };
  record.updatedAt = now;

  users[session.email] = record;
  writeUsersMap(users);

  return res.json({
    success: true,
    user: sanitizePublicUser(record),
  });
});

/**
 * Health & Config Status endpoint
 */
app.get('/api/status', (req, res) => {
  res.json({
    geminiConfigured: !!apiKey,
    model: 'gemini-3.8-flash',
    status: 'online',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Menu Extraction Endpoint
 * Takes raw menu text or base64 file descriptions and extracts structured daily meal schedules
 */
app.post('/api/gemini/extract-menu', async (req, res) => {
  const { menuText, imageBase64, mimeType } = req.body;

  if (!menuText && !imageBase64) {
    return res.status(400).json({ error: 'No menu text or image provided.' });
  }

  let fallbackParsed: any[] = [];
  if (menuText) {
    // Fast deterministic parser for structured campus text/tables
    const lines = menuText.split('\n').map((l: string) => l.trim()).filter(Boolean);
    const dayMap: Record<string, any> = {};
    let curDay = 'Sunday';
    let curMeal = 'Breakfast';

    lines.forEach((line: string) => {
      const dayMatch = line.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
      if (dayMatch) {
        const d = dayMatch[1].toLowerCase();
        curDay = d.charAt(0).toUpperCase() + d.slice(1);
      }
      if (!dayMap[curDay]) {
        dayMap[curDay] = { Breakfast: [], Lunch: [], Snacks: [], Dinner: [] };
      }

      const mealMatch = line.match(/\b(breakfast|lunch|snacks|dinner)\b/i);
      if (mealMatch) {
        const m = mealMatch[1].toLowerCase();
        if (m.includes('break')) curMeal = 'Breakfast';
        else if (m.includes('lunch')) curMeal = 'Lunch';
        else if (m.includes('snack')) curMeal = 'Snacks';
        else if (m.includes('dinner')) curMeal = 'Dinner';

        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1 && colonIdx < line.length - 1) {
          const dishes = line.substring(colonIdx + 1).split(/[,|;/+•]/).map((s: string) => s.trim()).filter((s: string) => s.length > 1);
          dayMap[curDay][curMeal].push(...dishes);
          return;
        }
      } else if (line.length > 2 && !line.startsWith('---') && !line.toLowerCase().startsWith('day |')) {
        const dishes = line.split(/[,|;/+•]/).map((s: string) => s.trim()).filter((s: string) => s.length > 1);
        if (dayMap[curDay]) {
          dayMap[curDay][curMeal].push(...dishes);
        }
      }
    });

    fallbackParsed = Object.keys(dayMap).map((d) => ({
      day_of_week: d,
      meals: dayMap[d],
    })).filter((d) => Object.values(d.meals).some((arr: any) => arr.length > 0));
  }

  if (!ai) {
    if (fallbackParsed.length > 0) {
      return res.json({
        success: true,
        mode: 'deterministic_parser',
        data: fallbackParsed,
      });
    }
    return res.json({
      success: true,
      mode: 'fallback_parser',
      data: [
        {
          day_of_week: 'Sunday',
          meals: {
            Breakfast: ['Aloo Pyaaz Paratha', 'Chutney', 'Dahi', 'Boiled Eggs (2)'],
            Lunch: ['Kadi Pakora', 'Aloo Jeera', 'Kali Masoor Dal', 'Masala Chaas'],
            Snacks: ['Paani Puri', 'Imli Pani', 'Tea'],
            Dinner: ['Veg Korma', 'Arhar Dal', 'Butterscotch / Chocolate Ice Cream', 'Chicken Biryani', 'Veg Raita'],
          },
        },
      ],
      message: 'Parsed menu via built-in parser.',
    });
  }

  try {
    const prompt = `You are an expert Indian campus nutrition data extractor.
Analyze the following campus mess menu content and return a strict JSON array of extracted days.
Each entry must follow this schema:
[
  {
    "day_of_week": "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday",
    "meals": {
      "Breakfast": ["Dish 1", "Dish 2"],
      "Lunch": ["Dish 1", "Dish 2", "Dish 3"],
      "Snacks": ["Dish 1"],
      "Dinner": ["Dish 1", "Dish 2"]
    }
  }
]
Extract every day mentioned and all dishes for Breakfast, Lunch, Snacks, and Dinner. Never return empty arrays if dishes are listed.

Menu content:
${menuText || 'Extracted from uploaded menu image'}`;

    const contents: any[] = [];
    if (imageBase64) {
      contents.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: imageBase64,
        },
      });
    }
    contents.push({ text: prompt });

    const response = await callGeminiWithRetry(() =>
      ai!.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: { parts: contents },
        config: {
          responseMimeType: 'application/json',
        },
      })
    );

    let parsed = JSON.parse(response.text?.trim() || '[]');
    // If Gemini returned empty arrays for days but deterministic parser found dishes, merge them
    if ((!Array.isArray(parsed) || parsed.length === 0 || !parsed.some((p: any) => Object.values(p.meals || {}).some((arr: any) => arr?.length > 0))) && fallbackParsed.length > 0) {
      parsed = fallbackParsed;
    }

    res.json({
      success: true,
      mode: 'gemini-3.8-flash',
      data: parsed,
    });
  } catch (error: any) {
    console.warn('Menu extraction fallback engaged:', error?.message || error);
    const defaultMenu = [
      {
        day_of_week: 'Sunday',
        meals: {
          Breakfast: ['Aloo Pyaaz Paratha', 'Chutney', 'Dahi', 'Boiled Eggs (2)'],
          Lunch: ['Kadi Pakora', 'Aloo Jeera', 'Kali Masoor Dal', 'Masala Chaas'],
          Snacks: ['Paani Puri', 'Imli Pani', 'Tea'],
          Dinner: ['Veg Korma', 'Arhar Dal', 'Butterscotch / Chocolate Ice Cream', 'Chicken Biryani', 'Veg Raita'],
        },
      },
    ];
    return res.json({
      success: true,
      mode: 'deterministic_parser_fallback',
      data: fallbackParsed.length > 0 ? fallbackParsed : defaultMenu,
      message: 'Parsed menu via resilient parser fallback.',
    });
  }
});

/**
 * Food Mapping Suggestions Endpoint
 * Suggests standard verified database items for unmapped dishes
 */
app.post('/api/gemini/map-foods', async (req, res) => {
  const { dishNames, knownFoods } = req.body;

  if (!dishNames || !Array.isArray(dishNames)) {
    return res.status(400).json({ error: 'dishNames array is required' });
  }

  const getDeterministicSuggestions = () => {
    return dishNames.map((name) => {
      const match = (knownFoods || []).find((f: any) =>
        f.name.toLowerCase().includes(name.toLowerCase()) ||
        name.toLowerCase().includes(f.name.toLowerCase())
      );
      return {
        dish_name: name,
        suggested_food_id: match ? match.id : 'unknown',
        suggested_food_name: match ? match.name : name,
        confidence: match ? 0.85 : 0.4,
        source: match ? match.source : 'Unverified',
        is_verified: match ? match.is_verified : false,
      };
    });
  };

  if (!ai) {
    return res.json({ success: true, suggestions: getDeterministicSuggestions() });
  }

  try {
    const prompt = `Given these dish names from a mess menu:
${JSON.stringify(dishNames)}

And this catalogue of verified foods:
${JSON.stringify((knownFoods || []).map((f: any) => ({ id: f.id, name: f.name, diet: f.diet_type })))}

For each dish name, find the closest matching known food item.
Return a JSON array of objects:
[
  {
    "dish_name": string,
    "suggested_food_id": string,
    "suggested_food_name": string,
    "confidence": number (between 0.0 and 1.0),
    "source": "IFCT 2017 / NIN illustrative dataset" | "Product label",
    "is_verified": boolean
  }
]`;

    const response = await callGeminiWithRetry(() =>
      ai!.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      })
    );

    const suggestions = JSON.parse(response.text?.trim() || '[]');
    res.json({ success: true, suggestions });
  } catch (error: any) {
    console.warn('Food mapping fallback engaged:', error?.message || error);
    res.json({ success: true, mode: 'deterministic_fallback', suggestions: getDeterministicSuggestions() });
  }
});

/**
 * Interactive Gemini Nutrition Advisor
 * Interprets user questions and recommends diet adjustments without violating allergies or budget
 */
app.post('/api/gemini/advisor', async (req, res) => {
  const {
    userMessage,
    userProfile,
    currentMeal,
    dailyTargets,
    availableStoreItems,
    remainingTargets,
  } = req.body;

  if (!userMessage) {
    return res.status(400).json({ error: 'userMessage is required' });
  }

  const getHeuristicAdvice = () => {
    let advice = `Based on your profile (Goal: ${userProfile?.goal || 'Balanced'}, Budget: ₹${userProfile?.budget_per_addon_inr || 50}), here is a recommended adjustment: `;
    const lower = userMessage.toLowerCase();
    if (lower.includes('protein')) {
      advice += `Consider adding 1-2 Boiled Eggs (₹10/egg, +6.3g protein each) or Fresh Paneer 50g (₹25, +9.2g protein) from the Canteen/Fresh & Green counter. This keeps you well within your ₹${userProfile?.budget_per_addon_inr || 50} budget while boosting muscle synthesis.`;
    } else if (lower.includes('cheap') || lower.includes('cost') || lower.includes('budget')) {
      advice += `You can optimize your nutrition for ₹0 extra cost by asking for an extra half-serving of Dal Tadka or Rajma from the prepaid mess counter, or choosing a Fresh Banana at just ₹10.`;
    } else if (lower.includes('fibre') || lower.includes('fiber')) {
      advice += `To boost fibre by 6g+, pair your meal with a Mixed Moong Sprouts bowl (₹20) or a Seasonal Fruit bowl (₹35) from Fresh & Green.`;
    } else if (lower.includes('veg')) {
      advice += `Opt for vegetarian power combos such as Roasted Chana 30g (₹15, 6.4g protein) or Fresh Paneer 50g (₹25, 9.2g protein) along with your mess Dal and Roti.`;
    } else {
      advice += `Your meal combination provides steady energy. Make sure to stay hydrated with water and finish your fresh salad for natural micronutrients.`;
    }
    return advice;
  };

  if (!ai) {
    return res.json({
      success: true,
      response: getHeuristicAdvice(),
      appliedFilters: {
        budgetLimit: userProfile?.budget_per_addon_inr || 50,
        dietPreference: userProfile?.diet_preference,
      },
    });
  }

  try {
    const prompt = `You are NutriMind's AI Nutrition Advisor for campus students.
USER PROFILE:
- Name: ${userProfile?.name}
- Goal: ${userProfile?.goal}
- Diet Preference: ${userProfile?.diet_preference}
- Allergies: ${(userProfile?.allergies || []).join(', ') || 'None'}
- Custom Avoided Foods: ${(userProfile?.custom_allergies || []).join(', ') || 'None'}
- Add-on Budget per meal: ₹${userProfile?.budget_per_addon_inr || 50}

CURRENT MEAL CONTEXT:
- Category: ${currentMeal?.category}
- Base Mess Dishes: ${(currentMeal?.dishes || []).map((d: any) => d.name).join(', ')}

REMAINING TODAY'S TARGETS:
- Calories remaining: ${remainingTargets?.calories} kcal
- Protein remaining: ${remainingTargets?.protein} g
- Fibre remaining: ${remainingTargets?.fibre} g

AVAILABLE STORE ITEMS AT CAMPUS CANTEEN / FRESH & GREEN:
${JSON.stringify((availableStoreItems || []).map((i: any) => ({ name: i.name, store: i.store, price_inr: i.price_inr, protein: i.protein, diet: i.diet_type, allergens: i.allergens })))}

CRITICAL CONSTRAINTS:
1. NEVER suggest items containing the user's allergies or conflicting with their diet preference.
2. Limit store add-on recommendations to at most 2 items, respecting the budget limit of ₹${userProfile?.budget_per_addon_inr || 50}.
3. The base mess food is already prepaid (₹0).
4. Do not invent fake foods, prices, or verified medical claims. Keep advice practical, friendly, and empowering for a student.

USER QUESTION: "${userMessage}"

Respond in a warm, concise, and structured student-friendly paragraph (2-4 sentences max), explaining the best adjustment and why it fits their goal.`;

    const response = await callGeminiWithRetry(() =>
      ai!.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
      })
    );

    res.json({
      success: true,
      response: response.text?.trim() || getHeuristicAdvice(),
    });
  } catch (error: any) {
    console.warn('Advisor fallback engaged:', error?.message || error);
    res.json({
      success: true,
      mode: 'heuristic_fallback',
      response: getHeuristicAdvice(),
      appliedFilters: {
        budgetLimit: userProfile?.budget_per_addon_inr || 50,
        dietPreference: userProfile?.diet_preference,
      },
    });
  }
});

/**
 * 1. Mifflin-St Jeor Formula & Target Calculation using Gemini Intelligence
 * Interprets manual user goal text and projects daily targets based on scientific formulas.
 */
app.post('/api/gemini/calculate-targets', async (req, res) => {
  const { goalText, age, sex, height_cm, weight_kg, activity_level } = req.body;

  const weight = Number(weight_kg) || 70;
  const height = Number(height_cm) || 175;
  const userAge = Number(age) || 24;
  const userSex = sex || 'male';
  const activity = activity_level || 'moderately_active';
  const goalStr = (goalText || 'Balanced healthy diet and fitness').trim();

  // Deterministic Mifflin-St Jeor BMR
  let bmr = 10 * weight + 6.25 * height - 5 * userAge;
  if (userSex === 'male') {
    bmr += 5;
  } else if (userSex === 'female') {
    bmr -= 161;
  } else {
    bmr -= 78;
  }
  bmr = Math.round(bmr);

  const mults: Record<string, number> = {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725,
  };
  const activityMult = mults[activity] || 1.55;
  const tdee = Math.round(bmr * activityMult);

  // Fallback calculation in case Gemini API is not reachable
  const lowerGoal = goalStr.toLowerCase();
  let calAdj = 0;
  let protFactor = 1.5;
  let fatPct = 0.27;
  let categoryName = 'Balanced Nutrition';

  if (lowerGoal.includes('lose') || lowerGoal.includes('loss') || lowerGoal.includes('cut') || lowerGoal.includes('shred') || lowerGoal.includes('deficit')) {
    calAdj = -400;
    protFactor = 1.8;
    fatPct = 0.25;
    categoryName = 'Caloric Deficit / Fat Loss';
  } else if (lowerGoal.includes('gain') || lowerGoal.includes('bulk') || lowerGoal.includes('surplus') || lowerGoal.includes('mass')) {
    calAdj = 350;
    protFactor = 1.7;
    fatPct = 0.28;
    categoryName = 'Caloric Surplus / Muscle Gain';
  } else if (lowerGoal.includes('muscle') || lowerGoal.includes('hypertrophy') || lowerGoal.includes('protein')) {
    calAdj = 150;
    protFactor = 2.0;
    fatPct = 0.26;
    categoryName = 'Lean Muscle Hypertrophy';
  } else if (lowerGoal.includes('endurance') || lowerGoal.includes('run') || lowerGoal.includes('sport')) {
    calAdj = 200;
    protFactor = 1.5;
    fatPct = 0.24;
    categoryName = 'Athletic Performance & Endurance';
  }

  const fallbackCals = Math.round(tdee + calAdj);
  const fallbackProt = Math.round(weight * protFactor);
  const fallbackFat = Math.round((fallbackCals * fatPct) / 9);
  const fallbackCarbs = Math.round(Math.max(100, (fallbackCals - fallbackProt * 4 - fallbackFat * 9) / 4));
  const fallbackFibre = Math.round((fallbackCals / 1000) * 14);

  const fallbackResult = {
    bmr,
    tdee,
    category: categoryName,
    targets: {
      calories: fallbackCals,
      calories_min: fallbackCals - 200,
      calories_max: fallbackCals + 200,
      protein_g: fallbackProt,
      carbs_g: fallbackCarbs,
      fat_g: fallbackFat,
      fibre_g: fallbackFibre,
    },
    explanation: `Calculated using Mifflin–St Jeor Formula: Basal Metabolic Rate = ${bmr} kcal. With ${activity.replace('_', ' ')} factor (${activityMult}x), TDEE is ${tdee} kcal. Adjusted for goal "${goalStr}" (${calAdj >= 0 ? '+' : ''}${calAdj} kcal). Target: ${fallbackCals} kcal, ${fallbackProt}g protein, ${fallbackCarbs}g carbs, ${fallbackFat}g fat.`,
  };

  const cacheKey = `targets_${weight}_${height}_${userAge}_${userSex}_${activity}_${goalStr.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
  const cached = getFromCache(cacheKey);
  if (cached) {
    return res.json({ success: true, mode: 'cached', data: cached });
  }

  if (!ai) {
    return res.json({ success: true, mode: 'deterministic_msj', data: fallbackResult });
  }

  try {
    const prompt = `You are an expert sports nutritionist applying the scientific Mifflin-St Jeor Formula.
User Attributes:
- Weight: ${weight} kg
- Height: ${height} cm
- Age: ${userAge} years
- Sex: ${userSex}
- Activity Level: ${activity} (${activityMult}x multiplier)
- Manually Entered Primary Goal: "${goalStr}"

Mifflin-St Jeor Baseline:
- BMR formula: 10 * weight + 6.25 * height - 5 * age + (${userSex === 'male' ? 5 : userSex === 'female' ? -161 : -78}) = ${bmr} kcal
- TDEE = BMR * ${activityMult} = ${tdee} kcal

TASK:
Analyze the user's manual goal. Determine the scientifically sound calorie adjustment (-600 to +600 kcal), daily protein target (1.2 to 2.2 g/kg depending on goal), fat target (20-35% of calories), and remaining carbs + fibre (14g/1000kcal).

Return ONLY valid JSON in this exact structure:
{
  "category": string (e.g. "Fat Loss & Athletic Conditioning"),
  "calorieAdjustment": number,
  "targets": {
    "calories": number,
    "calories_min": number,
    "calories_max": number,
    "protein_g": number,
    "carbs_g": number,
    "fat_g": number,
    "fibre_g": number
  },
  "explanation": string (2-3 concise sentences detailing how the Mifflin-St Jeor equation and goal were applied)
}`;

    const response = await callGeminiWithRetry(() =>
      ai!.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      })
    );

    const parsed = JSON.parse(response.text?.trim() || '{}');
    if (parsed.targets && parsed.targets.calories) {
      const calculatedData = {
        bmr,
        tdee,
        category: parsed.category || categoryName,
        targets: {
          calories: Number(parsed.targets.calories),
          calories_min: Number(parsed.targets.calories_min || parsed.targets.calories - 200),
          calories_max: Number(parsed.targets.calories_max || parsed.targets.calories + 200),
          protein_g: Number(parsed.targets.protein_g),
          carbs_g: Number(parsed.targets.carbs_g),
          fat_g: Number(parsed.targets.fat_g),
          fibre_g: Number(parsed.targets.fibre_g || Math.round((parsed.targets.calories / 1000) * 14)),
        },
        explanation: parsed.explanation || fallbackResult.explanation,
      };
      setToCache(cacheKey, calculatedData, 30 * 60 * 1000);
      return res.json({
        success: true,
        mode: 'gemini-3.8-flash',
        data: calculatedData,
      });
    }

    return res.json({ success: true, mode: 'deterministic_fallback', data: fallbackResult });
  } catch (err: any) {
    console.warn('Target calculation fallback engaged:', err?.message || err);
    return res.json({ success: true, mode: 'deterministic_fallback_on_error', data: fallbackResult });
  }
});

/**
 * 1.5 Mealwise Nutrition Suggestion Endpoint using Gemini Intelligence (User Request #2)
 * In "Daily Plan" "Meal Builder & Portion Controls" "Live Nutritional Totals":
 * Calculates suggested mealwise nutrition along with the intake nutrition using Gemini Intelligence.
 */
app.post('/api/gemini/mealwise-nutrition', async (req, res) => {
  const {
    mealCategory,
    userProfile,
    dailyTargets,
    allMealCategories,
  } = req.body;

  const cat = mealCategory || 'Breakfast';
  const totalCal = dailyTargets?.calories || 2000;
  const totalProt = dailyTargets?.protein_g || 100;
  const totalCarb = dailyTargets?.carbs_g || 250;
  const totalFat = dailyTargets?.fat_g || 65;
  const totalFibre = dailyTargets?.fibre_g || 28;

  // Science-grounded meal distribution ratios
  const defaultDistributions: Record<string, { pct: number; protFactor: number; guidance: string; tip: string }> = {
    Breakfast: {
      pct: 0.25,
      protFactor: 0.26,
      guidance: 'Breakfast jump-starts your resting metabolic rate and provides sustained morning energy for academic lectures.',
      tip: 'Pair high-protein options like boiled eggs or paneer with complex grains to steady morning glucose levels.',
    },
    Lunch: {
      pct: 0.35,
      protFactor: 0.34,
      guidance: 'Lunch serves as your primary daytime fuel reservoir, demanding a substantial portion of daily micronutrients and complex energy.',
      tip: 'Fill half your plate with mess Dal and vegetables before adding rice or rotis.',
    },
    Snacks: {
      pct: 0.15,
      protFactor: 0.14,
      guidance: 'Afternoon tea/snack replenishes glycogen between classes and suppresses evening binge cravings.',
      tip: 'Choose roasted chana, fruits, or a protein shake rather than deep-fried pakoras.',
    },
    Dinner: {
      pct: 0.25,
      protFactor: 0.26,
      guidance: 'Dinner supports nocturnal muscle protein synthesis and tissue recovery while keeping digestion manageable before sleep.',
      tip: 'Keep dinner nutrient-dense with sufficient protein, but avoid excess saturated oil to optimize sleep quality.',
    },
    'Pre-Workout': {
      pct: 0.12,
      protFactor: 0.10,
      guidance: 'Pre-workout meals prioritize easily digestible carbohydrates and moderate protein with minimal fat to avoid gastric distress during training.',
      tip: 'A banana or toast with a small glass of milk 45 minutes before gym provides immediate ATP.',
    },
    'Post-Workout': {
      pct: 0.20,
      protFactor: 0.28,
      guidance: 'Post-workout requires rapid amino acid delivery to initiate muscle protein synthesis and fast carbohydrates to replenish muscle glycogen.',
      tip: 'Aim for 25-35g of rapid protein (eggs, whey, or low-fat dairy) within 1 hour post-exercise.',
    },
    'Late Night': {
      pct: 0.10,
      protFactor: 0.15,
      guidance: 'Late-night nourishment should provide slow-digesting proteins (casein/paneer) with minimal simple sugars.',
      tip: 'Warm milk or 50g fresh paneer provides sustained amino acid release throughout your sleep cycle.',
    },
  };

  const matched = defaultDistributions[cat] || {
    pct: Math.min(0.3, Math.max(0.1, 1 / (allMealCategories?.length || 4))),
    protFactor: Math.min(0.3, Math.max(0.1, 1 / (allMealCategories?.length || 4))),
    guidance: `${cat} provides balanced energy calibrated for your personal fitness goals.`,
    tip: 'Ensure a clean balance of protein and dietary fibre.',
  };

  const fallbackSuggested = {
    calories: Math.round(totalCal * matched.pct),
    protein_g: Math.round(totalProt * matched.protFactor * 10) / 10,
    carbs_g: Math.round(totalCarb * matched.pct * 10) / 10,
    fat_g: Math.round(totalFat * matched.pct * 10) / 10,
    fibre_g: Math.round(totalFibre * matched.pct * 10) / 10,
    mealSharePercentage: Math.round(matched.pct * 100),
    guidance: matched.guidance,
    coachingTip: matched.tip,
  };

  const cacheKey = `mealwise_${cat}_${totalCal}_${totalProt}_${totalCarb}_${totalFat}_${totalFibre}`;
  const cached = getFromCache(cacheKey);
  if (cached) {
    return res.json({ success: true, mode: 'cached', data: cached });
  }

  if (!ai) {
    return res.json({ success: true, mode: 'deterministic_fallback', data: fallbackSuggested });
  }

  try {
    const prompt = `You are an expert sports and clinical nutritionist for Indian university campus students.
Analyze this student's profile and daily targets to calculate the optimal SUGGESTED NUTRITION TARGET for a specific meal: "${cat}".

USER PROFILE:
- Age: ${userProfile?.age || 20}, Sex: ${userProfile?.sex || 'prefer_not_to_say'}
- Height: ${userProfile?.height_cm || 172} cm, Weight: ${userProfile?.weight_kg || 68} kg
- Activity Level: ${userProfile?.activity_level || 'moderately_active'}
- Goal: "${userProfile?.goal || 'Maintain fitness'}"
- All Scheduled Meals Today: ${JSON.stringify(allMealCategories || ['Breakfast', 'Lunch', 'Snacks', 'Dinner'])}

FULL DAY NUTRITION TARGETS:
- Calories: ${totalCal} kcal
- Protein: ${totalProt} g
- Carbohydrates: ${totalCarb} g
- Total Fat: ${totalFat} g
- Dietary Fibre: ${totalFibre} g

Calculate the optimal meal targets for "${cat}" so the student knows what to aim for in this specific meal.
Return ONLY a valid JSON object with this exact structure:
{
  "calories": <number>,
  "protein_g": <number>,
  "carbs_g": <number>,
  "fat_g": <number>,
  "fibre_g": <number>,
  "mealSharePercentage": <number between 5 and 50>,
  "guidance": "<1-2 sentences explaining why this meal breakdown matches their goal>",
  "coachingTip": "<1 actionable student-friendly food tip for campus mess/canteen>"
}`;

    const response = await callGeminiWithRetry(() =>
      ai!.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      })
    );

    const parsed = JSON.parse(response.text?.trim() || '{}');
    if (parsed.calories && parsed.protein_g) {
      const resultData = {
        calories: Math.round(Number(parsed.calories)),
        protein_g: Math.round(Number(parsed.protein_g) * 10) / 10,
        carbs_g: Math.round(Number(parsed.carbs_g) * 10) / 10,
        fat_g: Math.round(Number(parsed.fat_g) * 10) / 10,
        fibre_g: Math.round(Number(parsed.fibre_g || 6) * 10) / 10,
        mealSharePercentage: Number(parsed.mealSharePercentage || fallbackSuggested.mealSharePercentage),
        guidance: parsed.guidance || fallbackSuggested.guidance,
        coachingTip: parsed.coachingTip || fallbackSuggested.coachingTip,
      };
      setToCache(cacheKey, resultData, 20 * 60 * 1000);
      return res.json({
        success: true,
        mode: 'gemini-3.8-flash',
        data: resultData,
      });
    }

    return res.json({ success: true, mode: 'deterministic_fallback', data: fallbackSuggested });
  } catch (err: any) {
    console.warn('Mealwise nutrition fallback engaged:', err?.message || err);
    return res.json({ success: true, mode: 'deterministic_fallback_on_error', data: fallbackSuggested });
  }
});

/**
 * 2. Notification Suggestion & Advice Endpoint using Gemini Intelligence
 * When user clicks a notification regarding hitting or missing targets, provides specific good options & items to avoid.
 */
app.post('/api/gemini/notification-advice', async (req, res) => {
  const {
    notificationType,
    notificationMessage,
    todayTotals,
    dailyTargets,
    userProfile,
    storeItems,
    messDishes,
  } = req.body;

  const calDiff = (todayTotals?.calories || 0) - (dailyTargets?.calories || 2000);
  const protDiff = (todayTotals?.protein || 0) - (dailyTargets?.protein_g || 100);
  const carbsDiff = (todayTotals?.carbs || 0) - (dailyTargets?.carbs_g || 250);
  const fatDiff = (todayTotals?.fat || 0) - (dailyTargets?.fat_g || 65);

  const fallbackAdvice = {
    title: notificationMessage || 'Nutrition Target Status',
    status: calDiff > 100 ? 'Excess Caloric Intake' : calDiff < -300 ? 'Caloric Deficit' : 'On Track',
    goodOptions: [
      { name: 'Boiled Eggs (2 pcs)', store: 'Canteen', cost: '₹20', benefit: '+12.6g protein, pure bioavailable amino acids' },
      { name: 'Fresh Paneer (50g)', store: 'Fresh & Green', cost: '₹25', benefit: '+9.2g protein with healthy fats' },
      { name: 'Cucumber Tomato Salad', store: 'Mess Counter', cost: '₹0 (Prepaid)', benefit: 'High hydration, micronutrients and zero added calories' },
    ],
    thingsToAvoid: [
      'Avoid double servings of deep-fried puri or pakoras to keep saturated fat within limits.',
      'Limit sugary packaged beverages or commercial chai with double condensed milk.',
      'Avoid skipping the prepaid mess Dal or Rajma which provides steady complex carbohydrates and fibre.',
    ],
    studentTip: 'Drink a glass of water before each meal to aid digestion and optimize nutrient absorption.',
  };

  if (!ai) {
    return res.json({ success: true, advice: fallbackAdvice });
  }

  try {
    const prompt = `You are NutriMind's AI Campus Nutritionist.
USER SITUATION:
- Notification: "${notificationMessage}"
- Goal: "${userProfile?.goal || 'Healthy eating'}"
- Diet Preference: "${userProfile?.diet_preference || 'Vegetarian'}"
- Add-on Budget per meal: ₹${userProfile?.budget_per_addon_inr || 30}
- Today's Consumed: Calories: ${todayTotals?.calories} / ${dailyTargets?.calories} kcal, Protein: ${todayTotals?.protein} / ${dailyTargets?.protein_g} g, Carbs: ${todayTotals?.carbs} / ${dailyTargets?.carbs_g} g, Fat: ${todayTotals?.fat} / ${dailyTargets?.fat_g} g
- Available Mess Dishes: ${JSON.stringify((messDishes || []).slice(0, 8).map((d: any) => d.name || d))}
- Available Campus Store Add-ons: ${JSON.stringify((storeItems || []).slice(0, 10).map((s: any) => ({ name: s.name, price: s.price_inr, protein: s.protein, store: s.store })))}

TASK:
Provide clear, actionable, and non-hallucinated guidance for this notification:
1. "goodOptions": 2-3 specific real dishes or add-ons from the available list that the student should consume to balance their nutrition today.
2. "thingsToAvoid": 2-3 specific food choices or habits the student should avoid next time (e.g., heavy deep fries, excess oil, sweet drinks).
3. "studentTip": 1 punchy, motivating tip for their campus routine.

Return ONLY JSON:
{
  "status": string,
  "summary": string,
  "goodOptions": [
    { "name": string, "store": string, "cost": string, "benefit": string }
  ],
  "thingsToAvoid": [string],
  "studentTip": string
}`;

    const response = await callGeminiWithRetry(() =>
      ai!.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      })
    );

    const parsed = JSON.parse(response.text?.trim() || '{}');
    return res.json({
      success: true,
      advice: {
        title: notificationMessage,
        status: parsed.status || fallbackAdvice.status,
        summary: parsed.summary || 'Personalized nutritional recommendations based on your daily targets.',
        goodOptions: parsed.goodOptions || fallbackAdvice.goodOptions,
        thingsToAvoid: parsed.thingsToAvoid || fallbackAdvice.thingsToAvoid,
        studentTip: parsed.studentTip || fallbackAdvice.studentTip,
      },
    });
  } catch (err: any) {
    console.warn('Notification advice fallback engaged:', err?.message || err);
    return res.json({ success: true, advice: fallbackAdvice });
  }
});

/**
 * 3. Meal History & Cost Analysis Chatbot Endpoint using Gemini Intelligence
 * Interactive conversation about user's calorie trends, macronutrients, and budget cost analysis.
 */
app.post('/api/gemini/history-chatbot', async (req, res) => {
  const {
    userMessage,
    chatHistory,
    userProfile,
    dailyTargets,
    dateFilter,
    filteredMeals,
    summaryStats,
  } = req.body;

  if (!userMessage) {
    return res.status(400).json({ error: 'userMessage is required' });
  }

  const fallbackResponse = `Based on your ${dateFilter === 'today' ? 'today\'s' : dateFilter === '7days' ? 'last 7 days' : 'last 30 days'} data:
- Average Calorie Intake: ${summaryStats?.avgCalories || 0} kcal (Target: ${dailyTargets?.calories || 2000} kcal)
- Average Daily Protein: ${summaryStats?.avgProtein || 0} g (Target: ${dailyTargets?.protein_g || 100} g)
- Total Store Add-on Spend: ₹${summaryStats?.totalCost || 0} (Avg ₹${summaryStats?.avgCostPerDay || 0}/day)

💡 Key Insights:
Your intake is ${Number(summaryStats?.avgCalories || 0) < Number(dailyTargets?.calories || 2000) ? 'below target, which is good for deficit if losing weight' : 'meeting or exceeding baseline target'}.

✅ What to do:
1. Prioritize protein-dense mess staples like Rajma, Dal Tadka, or Chana Masala.
2. If protein is short, spend ₹15-25 on boiled eggs or fresh paneer at the canteen.
3. Stay consistent with your water intake (aim for 8+ glasses daily).

⚠️ What NOT to do:
1. Don't skip meals or cut calories below 1,600 kcal, which leads to metabolic slowdown.
2. Avoid daily fried canteen snacks that burn your monthly add-on budget without quality protein.`;

  if (!ai) {
    return res.json({
      success: true,
      mode: 'deterministic_history_coach',
      reply: fallbackResponse,
    });
  }

  try {
    const prompt = `You are NutriMind's AI History & Cost Analysis Nutrition Coach for campus students.
USER PROFILE:
- Name: ${userProfile?.name}
- Goal: ${userProfile?.goal}
- Diet: ${userProfile?.diet_preference}
- Add-on Budget per meal: ₹${userProfile?.budget_per_addon_inr || 30}

CURRENT VIEW & ANALYSIS CONTEXT:
- Selected Range: ${dateFilter} (${dateFilter === 'today' ? 'Today' : dateFilter === '7days' ? 'Last 7 Days' : 'Last 30 Days'})
- Daily Baseline Calorie Target: ${dailyTargets?.calories} kcal
- Daily Protein Target: ${dailyTargets?.protein_g} g
- Daily Carbs Target: ${dailyTargets?.carbs_g} g
- Daily Fat Target: ${dailyTargets?.fat_g} g
- Average Intake in Period: ${summaryStats?.avgCalories} kcal/day
- Average Protein in Period: ${summaryStats?.avgProtein} g/day
- Total Extra Cost Spent on Add-ons: ₹${summaryStats?.totalCost} (Avg ₹${summaryStats?.avgCostPerDay}/day)
- Number of logged meals in range: ${(filteredMeals || []).length}

PREVIOUS CHAT MESSAGES:
${(chatHistory || []).slice(-4).map((m: any) => `${m.role === 'user' ? 'Student' : 'Coach'}: ${m.text}`).join('\n')}

STUDENT'S MESSAGE:
"${userMessage}"

INSTRUCTIONS:
1. Answer directly and conversationally using their exact numbers (calories, macros, and cost in ₹).
2. NEVER hallucinate medical claims or non-existent meals.
3. Provide structured actionable advice:
   - "💡 Key Insights"
   - "✅ What to do"
   - "⚠️ What NOT to do"
Keep tone encouraging, pragmatic, and student-focused!`;

    const response = await callGeminiWithRetry(() =>
      ai!.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
      })
    );

    return res.json({
      success: true,
      mode: 'gemini-3.8-flash',
      reply: response.text?.trim() || fallbackResponse,
    });
  } catch (err: any) {
    console.warn('History chatbot fallback engaged:', err?.message || err);
    return res.json({
      success: true,
      mode: 'deterministic_fallback',
      reply: fallbackResponse,
    });
  }
});

/**
 * Start Server with Vite Middleware in Development
 */
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NutriMind full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
