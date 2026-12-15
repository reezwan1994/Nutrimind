import {
  FoodItem,
  LoggedMeal,
  MessMenuDay,
  UserProfile,
  FoodMappingItem,
} from '../types/nutrition';
import {
  DEFAULT_USER_PROFILE,
  INITIAL_LOGGED_MEALS,
  SAMPLE_FOOD_ITEMS,
  SAMPLE_MESS_WEEK_MENU,
  INITIAL_FOOD_MAPPINGS,
} from '../data/mockData';

const STORAGE_KEYS = {
  USER_PROFILE: 'nutrimind_user_profile',
  STORE_ITEMS: 'nutrimind_store_items',
  MESS_MENU: 'nutrimind_mess_menu',
  LOGGED_MEALS: 'nutrimind_logged_meals',
  FOOD_MAPPINGS: 'nutrimind_food_mappings',
  FIREBASE_CONFIG: 'nutrimind_firebase_config',
  AUTH_STATE: 'nutrimind_auth_user',
  WATER_INTAKE: 'nutrimind_water_intake',
  WATER_LOGS: 'nutrimind_water_logs',
  CUSTOM_SERVING_SIZES: 'nutrimind_custom_serving_sizes',
  CUSTOM_MEALS: 'nutrimind_custom_meals',
  REGISTERED_ACCOUNTS: 'nutrimind_registered_students',
};

// Simple event emitter for reactive updates
type StorageListener = () => void;
const listeners: Set<StorageListener> = new Set();

export function subscribeToStorage(listener: StorageListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (e) {
      console.error('Storage listener error:', e);
    }
  });
}

/**
 * User Profile — Guaranteed Authoritative Name Synchronization
 */
export function getSavedUserProfile(): UserProfile {
  let profile = { ...DEFAULT_USER_PROFILE };
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    if (raw) {
      profile = JSON.parse(raw);
    }
  } catch (e) {
    console.error('Error reading user profile:', e);
  }

  // Authoritative sync: Always keep profile.name and profile.email strictly synced with active auth user
  try {
    const authRaw = localStorage.getItem(STORAGE_KEYS.AUTH_STATE);
    if (authRaw) {
      const auth = JSON.parse(authRaw);
      if (auth && auth.displayName && auth.displayName.trim()) {
        profile.name = auth.displayName.trim();
        profile.email = auth.email || profile.email;
        if (auth.uid) profile.id = auth.uid;
      }
    }
  } catch (e) {
    // ignore
  }

  return profile;
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    // If authUser exists, also ensure auth.displayName stays synchronized with no divergence
    const authRaw = localStorage.getItem(STORAGE_KEYS.AUTH_STATE);
    if (authRaw) {
      const auth = JSON.parse(authRaw);
      if (auth && profile.name && auth.displayName !== profile.name.trim()) {
        auth.displayName = profile.name.trim();
        localStorage.setItem(STORAGE_KEYS.AUTH_STATE, JSON.stringify(auth));
      }
    }
    localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
    notifyListeners();
  } catch (e) {
    console.error('Error saving user profile:', e);
  }
}

/**
 * Store Items (Canteen, Fresh & Green)
 */
export function getSavedStoreItems(): FoodItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STORE_ITEMS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading store items:', e);
  }
  return SAMPLE_FOOD_ITEMS;
}

export function saveStoreItems(items: FoodItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.STORE_ITEMS, JSON.stringify(items));
    notifyListeners();
  } catch (e) {
    console.error('Error saving store items:', e);
  }
}

export function addStoreItem(item: FoodItem): void {
  const current = getSavedStoreItems();
  const updated = [item, ...current.filter((i) => i.id !== item.id)];
  saveStoreItems(updated);
}

export function deleteStoreItem(id: string): void {
  const current = getSavedStoreItems();
  const updated = current.filter((i) => i.id !== id);
  saveStoreItems(updated);
}

export function updateStoreItem(item: FoodItem): void {
  const current = getSavedStoreItems();
  const updated = current.map((i) => (i.id === item.id ? item : i));
  saveStoreItems(updated);
}

/**
 * Mess Menu
 */
export function getSavedMessMenu(): Record<string, MessMenuDay> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MESS_MENU);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading mess menu:', e);
  }
  return SAMPLE_MESS_WEEK_MENU;
}

export function saveMessMenu(menu: Record<string, MessMenuDay>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.MESS_MENU, JSON.stringify(menu));
    notifyListeners();
  } catch (e) {
    console.error('Error saving mess menu:', e);
  }
}

/**
 * Logged Meals
 */
export function getSavedLoggedMeals(): LoggedMeal[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOGGED_MEALS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading logged meals:', e);
  }
  return INITIAL_LOGGED_MEALS;
}

export function saveLoggedMeals(meals: LoggedMeal[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.LOGGED_MEALS, JSON.stringify(meals));
    notifyListeners();
  } catch (e) {
    console.error('Error saving logged meals:', e);
  }
}

export function addLoggedMeal(meal: LoggedMeal): void {
  const current = getSavedLoggedMeals();
  // Prevent duplicate insertion
  const existingIdx = current.findIndex((m) => m.id === meal.id);
  if (existingIdx >= 0) {
    const updated = [...current];
    updated[existingIdx] = meal;
    saveLoggedMeals(updated);
  } else {
    saveLoggedMeals([meal, ...current]);
  }
}

export function updateLoggedMeal(meal: LoggedMeal): void {
  const current = getSavedLoggedMeals();
  const updated = current.map((m) => (m.id === meal.id ? meal : m));
  saveLoggedMeals(updated);
}

export function deleteLoggedMeal(id: string): void {
  const current = getSavedLoggedMeals();
  const updated = current.filter((m) => m.id !== id);
  saveLoggedMeals(updated);
}

/**
 * Food Mappings
 */
export function getSavedFoodMappings(): FoodMappingItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FOOD_MAPPINGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading food mappings:', e);
  }
  return INITIAL_FOOD_MAPPINGS;
}

export function saveFoodMappings(mappings: FoodMappingItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FOOD_MAPPINGS, JSON.stringify(mappings));
    notifyListeners();
  } catch (e) {
    console.error('Error saving food mappings:', e);
  }
}

/**
 * Reset Demo Data
 */
export function resetDemoData(): void {
  localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(DEFAULT_USER_PROFILE));
  localStorage.setItem(STORAGE_KEYS.STORE_ITEMS, JSON.stringify(SAMPLE_FOOD_ITEMS));
  localStorage.setItem(STORAGE_KEYS.MESS_MENU, JSON.stringify(SAMPLE_MESS_WEEK_MENU));
  localStorage.setItem(STORAGE_KEYS.LOGGED_MEALS, JSON.stringify(INITIAL_LOGGED_MEALS));
  localStorage.setItem(STORAGE_KEYS.FOOD_MAPPINGS, JSON.stringify(INITIAL_FOOD_MAPPINGS));
  notifyListeners();
}

export type UserRole = 'student';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  studentRollNo?: string;
  isDemo?: boolean;
}

export function getActiveAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_STATE);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.role = 'student';
      return parsed;
    }
  } catch (e) {
    console.error('Error reading auth state:', e);
  }
  return null;
}

export function setActiveAuthUser(user: AuthUser | null): void {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.AUTH_STATE, JSON.stringify(user));
      // Authoritative synchronization: immediately update userProfile in localStorage so name is NEVER conflicting
      const rawProf = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      let profile: UserProfile = rawProf ? JSON.parse(rawProf) : { ...DEFAULT_USER_PROFILE };
      profile.id = user.uid;
      profile.name = user.displayName.trim();
      profile.email = user.email.trim();
      localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
    } else {
      localStorage.removeItem(STORAGE_KEYS.AUTH_STATE);
    }
    notifyListeners();
  } catch (e) {
    console.error('Error saving auth state:', e);
  }
}

export interface RegisteredAccount {
  email: string;
  name: string;
  rollNo?: string;
}

export function getRegisteredAccount(email: string): RegisteredAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REGISTERED_ACCOUNTS);
    if (raw) {
      const map: Record<string, RegisteredAccount> = JSON.parse(raw);
      return map[email.trim().toLowerCase()] || null;
    }
  } catch (e) {
    console.error('Error reading registered accounts:', e);
  }
  return null;
}

export function saveRegisteredAccount(account: RegisteredAccount): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REGISTERED_ACCOUNTS);
    const map: Record<string, RegisteredAccount> = raw ? JSON.parse(raw) : {};
    map[account.email.trim().toLowerCase()] = {
      email: account.email.trim().toLowerCase(),
      name: account.name.trim(),
      rollNo: account.rollNo?.trim(),
    };
    localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(map));
  } catch (e) {
    console.error('Error saving registered account:', e);
  }
}

export interface FirebaseClientConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

export function getSavedFirebaseConfig(): FirebaseClientConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FIREBASE_CONFIG);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading firebase config:', e);
  }
  return null;
}

export function saveFirebaseConfig(config: FirebaseClientConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FIREBASE_CONFIG, JSON.stringify(config));
    notifyListeners();
  } catch (e) {
    console.error('Error saving firebase config:', e);
  }
}

/**
 * Water Intake & Hydration Log Tracking
 */
export interface WaterLogItem {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // ISO
  time: string; // e.g. "08:30 AM"
  amountMl: number;
  glasses: number;
  containerType: 'Glass' | 'Bottle' | 'Shaker' | 'Flask' | 'Custom';
  label: string;
}

export interface CustomServingSize {
  itemId: string;
  amount: number;
  unit: 'gm' | 'ml';
  descriptor?: string;
  formatted: string;
}

// Generate realistic seed water logs for the past 30 days
function generateInitialWaterLogs(): WaterLogItem[] {
  const logs: WaterLogItem[] = [];
  const now = new Date();

  // Common hydration times and containers
  const schedule = [
    { hour: 7, minute: 30, ml: 250, container: 'Glass' as const, label: 'Morning Wakeup Glass' },
    { hour: 10, minute: 15, ml: 500, container: 'Bottle' as const, label: 'Post-Lecture Bottle' },
    { hour: 13, minute: 0, ml: 250, container: 'Glass' as const, label: 'Lunch Hydration' },
    { hour: 16, minute: 45, ml: 750, container: 'Shaker' as const, label: 'Gym / Sports Session' },
    { hour: 20, minute: 30, ml: 250, container: 'Glass' as const, label: 'Dinner Glass' },
    { hour: 22, minute: 15, ml: 250, container: 'Glass' as const, label: 'Night Sip' },
  ];

  for (let i = 0; i < 30; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];

    // For today, only include events that are earlier than or at midday/afternoon (e.g. first 4 items)
    const itemsToInclude = i === 0 ? schedule.slice(0, 4) : schedule.slice(0, 4 + (i % 3));

    itemsToInclude.forEach((slot, idx) => {
      const eventDate = new Date(d);
      eventDate.setHours(slot.hour, slot.minute, 0, 0);

      const period = slot.hour >= 12 ? 'PM' : 'AM';
      const dispHour = slot.hour % 12 === 0 ? 12 : slot.hour % 12;
      const dispMin = slot.minute < 10 ? `0${slot.minute}` : `${slot.minute}`;
      const timeStr = `${dispHour}:${dispMin} ${period}`;

      logs.push({
        id: `water_${dateStr}_${idx}`,
        date: dateStr,
        timestamp: eventDate.toISOString(),
        time: timeStr,
        amountMl: slot.ml,
        glasses: Math.round((slot.ml / 250) * 10) / 10,
        containerType: slot.container,
        label: slot.label,
      });
    });
  }

  return logs;
}

export function getSavedWaterLogs(): WaterLogItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WATER_LOGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading water logs:', e);
  }
  const initial = generateInitialWaterLogs();
  try {
    localStorage.setItem(STORAGE_KEYS.WATER_LOGS, JSON.stringify(initial));
  } catch (e) {
    console.error('Error saving initial water logs:', e);
  }
  return initial;
}

export function saveWaterLogs(logs: WaterLogItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WATER_LOGS, JSON.stringify(logs));
    notifyListeners();
  } catch (e) {
    console.error('Error saving water logs:', e);
  }
}

export function getWaterLogsForDate(date: string): WaterLogItem[] {
  const all = getSavedWaterLogs();
  return all.filter((l) => l.date === date);
}

export function addWaterLog(
  entry: Omit<WaterLogItem, 'id' | 'timestamp' | 'time' | 'glasses'> & {
    time?: string;
    glasses?: number;
  }
): WaterLogItem {
  const all = getSavedWaterLogs();
  const now = new Date();
  const timeStr =
    entry.time ||
    now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const glasses = entry.glasses || Math.round((entry.amountMl / 250) * 10) / 10;

  const newLog: WaterLogItem = {
    id: `water_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    date: entry.date,
    timestamp: now.toISOString(),
    time: timeStr,
    amountMl: entry.amountMl,
    glasses,
    containerType: entry.containerType || 'Glass',
    label: entry.label || `${entry.amountMl} ml (${entry.containerType || 'Water'})`,
  };

  const updated = [newLog, ...all];
  saveWaterLogs(updated);

  // Sync with water intake glasses
  const dateLogs = updated.filter((l) => l.date === entry.date);
  const totalMl = dateLogs.reduce((sum, l) => sum + l.amountMl, 0);
  const totalGlasses = Math.round(totalMl / 250);
  setWaterGlassesForDate(entry.date, totalGlasses);

  return newLog;
}

export function deleteWaterLog(id: string): void {
  const all = getSavedWaterLogs();
  const target = all.find((l) => l.id === id);
  const updated = all.filter((l) => l.id !== id);
  saveWaterLogs(updated);

  if (target) {
    const remainingForDate = updated.filter((l) => l.date === target.date);
    const totalMl = remainingForDate.reduce((sum, l) => sum + l.amountMl, 0);
    const totalGlasses = Math.round(totalMl / 250);
    setWaterGlassesForDate(target.date, totalGlasses);
  }
}

export function clearWaterLogsForDate(date: string): void {
  const all = getSavedWaterLogs();
  const updated = all.filter((l) => l.date !== date);
  saveWaterLogs(updated);
  setWaterGlassesForDate(date, 0);
}

export function getSavedWaterIntake(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WATER_INTAKE);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading water intake:', e);
  }
  // Compute from logs if available
  const logs = getSavedWaterLogs();
  const intake: Record<string, number> = {};
  logs.forEach((l) => {
    intake[l.date] = (intake[l.date] || 0) + l.amountMl;
  });
  const glassesRecord: Record<string, number> = {};
  Object.keys(intake).forEach((d) => {
    glassesRecord[d] = Math.round(intake[d] / 250);
  });
  return glassesRecord;
}

export function saveWaterIntake(record: Record<string, number>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WATER_INTAKE, JSON.stringify(record));
    notifyListeners();
  } catch (e) {
    console.error('Error saving water intake:', e);
  }
}

export function getWaterGlassesForDate(date: string): number {
  const all = getSavedWaterIntake();
  if (all[date] !== undefined) return all[date];
  const dateLogs = getWaterLogsForDate(date);
  const ml = dateLogs.reduce((acc, l) => acc + l.amountMl, 0);
  return Math.round(ml / 250);
}

export function setWaterGlassesForDate(date: string, glasses: number): void {
  const all = getSavedWaterIntake();
  const updated = {
    ...all,
    [date]: Math.max(0, glasses),
  };
  saveWaterIntake(updated);
}

/**
 * Custom Serving Sizes for Mess Dishes & Add-on Items
 */
export function getSavedCustomServingSizes(): Record<string, CustomServingSize> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_SERVING_SIZES);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading custom serving sizes:', e);
  }
  return {};
}

export function saveCustomServingSize(
  itemId: string,
  size: { amount: number; unit: 'gm' | 'ml'; descriptor?: string }
): void {
  try {
    const all = getSavedCustomServingSizes();
    const desc = size.descriptor?.trim();
    const formatted = desc ? `${size.amount} ${size.unit} (${desc})` : `${size.amount} ${size.unit}`;
    const updated = {
      ...all,
      [itemId]: {
        itemId,
        amount: size.amount,
        unit: size.unit,
        descriptor: desc || undefined,
        formatted,
      },
    };
    localStorage.setItem(STORAGE_KEYS.CUSTOM_SERVING_SIZES, JSON.stringify(updated));
    notifyListeners();
  } catch (e) {
    console.error('Error saving custom serving size:', e);
  }
}

export function resetCustomServingSize(itemId: string): void {
  try {
    const all = getSavedCustomServingSizes();
    if (all[itemId]) {
      const copy = { ...all };
      delete copy[itemId];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_SERVING_SIZES, JSON.stringify(copy));
      notifyListeners();
    }
  } catch (e) {
    console.error('Error resetting custom serving size:', e);
  }
}

/**
 * Custom Meal Categories (User Request: add another meal in addition to breakfast, lunch, snacks, dinner)
 */
export function getSavedCustomMeals(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_MEALS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading custom meals:', e);
  }
  return [];
}

export function saveCustomMeal(mealName: string): string[] {
  const current = getSavedCustomMeals();
  const trimmed = mealName.trim();
  if (!trimmed) return current;

  // Avoid duplicates (case-insensitive check)
  const standard = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
  if (
    standard.some((m) => m.toLowerCase() === trimmed.toLowerCase()) ||
    current.some((m) => m.toLowerCase() === trimmed.toLowerCase())
  ) {
    return current;
  }

  const updated = [...current, trimmed];
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_MEALS, JSON.stringify(updated));
    notifyListeners();
  } catch (e) {
    console.error('Error saving custom meal:', e);
  }
  return updated;
}

export function removeCustomMeal(mealName: string): string[] {
  const current = getSavedCustomMeals();
  const updated = current.filter((m) => m.toLowerCase() !== mealName.trim().toLowerCase());
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_MEALS, JSON.stringify(updated));
    notifyListeners();
  } catch (e) {
    console.error('Error removing custom meal:', e);
  }
  return updated;
}
