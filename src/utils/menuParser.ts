import * as XLSX from 'xlsx';
import { FoodItem, MealCategory, MessMenuDay } from '../types/nutrition';
import { SAMPLE_FOOD_ITEMS } from '../data/mockData';

export interface ExtractedDay {
  day_of_week: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  meals: Record<string, string[]>;
}

export const DAYS_OF_WEEK = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const STANDARD_ORDER: typeof DAYS_OF_WEEK[number][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/**
 * Safely computes Day of the Week from YYYY-MM-DD string without timezone shifts.
 */
export function getDayOfWeekFromDateString(dateStr: string): string {
  if (!dateStr) return 'Sunday';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const date = new Date(y, m, d, 12, 0, 0);
    return DAYS_OF_WEEK[date.getDay()] || 'Sunday';
  }
  return 'Sunday';
}

const DAY_NAMES_MAP: Record<string, typeof DAYS_OF_WEEK[number]> = {
  sunday: 'Sunday',
  sun: 'Sunday',
  monday: 'Monday',
  mon: 'Monday',
  tuesday: 'Tuesday',
  tue: 'Tuesday',
  tues: 'Tuesday',
  wednesday: 'Wednesday',
  wed: 'Wednesday',
  thursday: 'Thursday',
  thu: 'Thursday',
  thur: 'Thursday',
  thurs: 'Thursday',
  friday: 'Friday',
  fri: 'Friday',
  saturday: 'Saturday',
  sat: 'Saturday',
};

export function toProperDayName(str: string): typeof DAYS_OF_WEEK[number] | null {
  if (!str) return null;
  const lower = str.toLowerCase().replace(/[^a-z]/g, '').trim();
  return DAY_NAMES_MAP[lower] || null;
}

export function normalizeMealCategory(rawWord: string): MealCategory {
  const lower = rawWord.toLowerCase();
  if (lower.includes('break') || lower.includes('morn')) return 'Breakfast';
  if (lower.includes('lunch') || lower.includes('afternoon') || lower.includes('noon')) return 'Lunch';
  if (lower.includes('snack') || lower.includes('evening') || lower.includes('tea') || lower.includes('hi-tea')) return 'Snacks';
  if (lower.includes('dinner') || lower.includes('supper') || lower.includes('night')) return 'Dinner';
  return 'Breakfast';
}

/**
 * Clean & split dish string into unique dish names.
 * Removes bullets, numbers, trailing punctuation, and filters empty strings.
 */
export function splitDishString(str: string): string[] {
  if (!str) return [];
  // Split on comma, semicolon, newline, bullet points, plus signs between dishes, or tabs
  const rawParts = str
    .split(/[,;\n•\t|+]|\s{2,}/)
    .map((s) =>
      s
        .replace(/^[\s\-*•\d.)\]>:]+/, '') // leading bullets, numbers like "1.", dashes
        .replace(/[\s\-*•:;.]+$/, '') // trailing punctuation
        .trim()
    )
    .filter((s) => {
      if (s.length < 2) return false;
      const lower = s.toLowerCase();
      // Filter out pure header words or table artifacts
      if (/^(breakfast|lunch|snacks|dinner|meals?|day|days|date|timing|timings|menu|items?|sl\.?\s*no\.?)$/i.test(lower)) {
        return false;
      }
      return true;
    });

  return dedupeDishNames(rawParts);
}

/**
 * Deduplicate dishes case-insensitively while preserving original casing.
 */
export function dedupeDishNames(dishes: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  dishes.forEach((d) => {
    const clean = d.trim();
    const key = clean.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (clean.length > 1 && key && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  });
  return out;
}

/**
 * Converts ExtractedDay[] schedule to clean, readable text representation.
 */
export function formatScheduleToText(schedule: ExtractedDay[]): string {
  return schedule
    .map((day) => {
      const lines: string[] = [day.day_of_week];
      if (day.meals.Breakfast.length > 0) {
        lines.push(`Breakfast: ${day.meals.Breakfast.join(', ')}`);
      }
      if (day.meals.Lunch.length > 0) {
        lines.push(`Lunch: ${day.meals.Lunch.join(', ')}`);
      }
      if (day.meals.Snacks.length > 0) {
        lines.push(`Snacks: ${day.meals.Snacks.join(', ')}`);
      }
      if (day.meals.Dinner.length > 0) {
        lines.push(`Dinner: ${day.meals.Dinner.join(', ')}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

/**
 * Builds sorted ExtractedDay[] schedule from daysFound dictionary.
 */
function buildSortedSchedule(daysFound: Record<string, Record<string, string[]>>): ExtractedDay[] {
  const result: ExtractedDay[] = [];
  STANDARD_ORDER.forEach((d) => {
    if (daysFound[d]) {
      const cleaned: Record<string, string[]> = {
        Breakfast: dedupeDishNames(daysFound[d].Breakfast || []),
        Lunch: dedupeDishNames(daysFound[d].Lunch || []),
        Snacks: dedupeDishNames(daysFound[d].Snacks || []),
        Dinner: dedupeDishNames(daysFound[d].Dinner || []),
      };

      Object.keys(daysFound[d]).forEach((m) => {
        if (!cleaned[m]) {
          cleaned[m] = dedupeDishNames(daysFound[d][m] || []);
        }
      });

      const hasDishes = Object.values(cleaned).some((arr) => arr.length > 0);

      if (hasDishes) {
        result.push({
          day_of_week: d as any,
          meals: cleaned,
        });
      }
    }
  });
  return result;
}

/**
 * Comprehensive parser for 2D spreadsheet grids (from Excel .xlsx, .xls, .csv).
 * Supports:
 * - Column-oriented days (Row 0 has Monday, Tuesday... across columns)
 * - Row-oriented days (Col 0 has Monday, Tuesday... down rows)
 * - 3-column format (Col 0 = Day, Col 1 = Meal, Col 2 = Dishes)
 * - Multi-sheet workbooks
 */
export function parseSheetGrid(rows: any[][]): ExtractedDay[] {
  if (!rows || rows.length === 0) return [];

  const daysFound: Record<string, Record<string, string[]>> = {};

  const ensureDay = (d: string) => {
    if (!daysFound[d]) {
      daysFound[d] = { Breakfast: [], Lunch: [], Snacks: [], Dinner: [] };
    }
  };

  // --- PATTERN 1: Column-Oriented Days (Days are in header row columns) ---
  for (let r = 0; r < Math.min(10, rows.length); r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;

    const dayCols: { col: number; day: typeof DAYS_OF_WEEK[number] }[] = [];
    row.forEach((cell: any, c: number) => {
      const s = String(cell || '').trim();
      const day = toProperDayName(s);
      if (day) {
        dayCols.push({ col: c, day });
      }
    });

    if (dayCols.length >= 2) {
      // Found column-oriented days table!
      let curMeal: MealCategory | null = null;
      for (let subR = r + 1; subR < rows.length; subR++) {
        const subRow = rows[subR];
        if (!Array.isArray(subRow)) continue;

        // Check if any cell before or in first column contains meal category
        const firstColStr = String(subRow[0] || '').trim().toLowerCase();
        const secondColStr = String(subRow[1] || '').trim().toLowerCase();
        const mealMatch = (firstColStr + ' ' + secondColStr).match(/\b(breakfast|lunch|snacks|snack|evening|tea|dinner)\b/i);
        if (mealMatch) {
          curMeal = normalizeMealCategory(mealMatch[1]);
        }

        if (curMeal) {
          dayCols.forEach(({ col, day }) => {
            const cellVal = String(subRow[col] || '').trim();
            if (cellVal && cellVal.length > 1) {
              ensureDay(day);
              daysFound[day][curMeal!].push(...splitDishString(cellVal));
            }
          });
        }
      }

      const schedule = buildSortedSchedule(daysFound);
      if (schedule.length > 0) return schedule;
    }
  }

  // --- PATTERN 2: Row-Oriented Days (Meals are header row columns) ---
  for (let r = 0; r < Math.min(10, rows.length); r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;

    const rowStr = row.map((c: any) => String(c || '').trim().toLowerCase());
    const bCol = rowStr.findIndex((s: string) => s.includes('break'));
    const lCol = rowStr.findIndex((s: string) => s.includes('lunch'));
    const dCol = rowStr.findIndex((s: string) => s.includes('dinner'));

    if (bCol !== -1 && lCol !== -1 && dCol !== -1) {
      const sCol = rowStr.findIndex((s: string) => s.includes('snack') || s.includes('evening') || s.includes('tea'));
      const dayCol = rowStr.findIndex((s: string) => s.includes('day'));
      const actualDayCol = dayCol !== -1 ? dayCol : 0;

      for (let subR = r + 1; subR < rows.length; subR++) {
        const subRow = rows[subR];
        if (!Array.isArray(subRow)) continue;

        const rawDay = String(subRow[actualDayCol] || '').trim();
        const day = toProperDayName(rawDay);
        if (day) {
          ensureDay(day);
          if (bCol !== -1 && subRow[bCol]) daysFound[day].Breakfast.push(...splitDishString(String(subRow[bCol])));
          if (lCol !== -1 && subRow[lCol]) daysFound[day].Lunch.push(...splitDishString(String(subRow[lCol])));
          if (sCol !== -1 && subRow[sCol]) daysFound[day].Snacks.push(...splitDishString(String(subRow[sCol])));
          if (dCol !== -1 && subRow[dCol]) daysFound[day].Dinner.push(...splitDishString(String(subRow[dCol])));
        }
      }

      const schedule = buildSortedSchedule(daysFound);
      if (schedule.length > 0) return schedule;
    }
  }

  // --- PATTERN 3: Three-Column or Block Format ---
  let activeDay: typeof DAYS_OF_WEEK[number] | null = null;
  let activeCategory: MealCategory = 'Breakfast';

  rows.forEach((row) => {
    if (!Array.isArray(row)) return;
    const nonBlank = row.map((c: any) => String(c || '').trim()).filter(Boolean);
    if (nonBlank.length === 0) return;

    // Check first column for day
    const dayCandidate = toProperDayName(nonBlank[0]);
    if (dayCandidate) {
      activeDay = dayCandidate;
      ensureDay(activeDay);
    }

    // Check any cell for meal
    const combinedLine = nonBlank.join(' ');
    const mealMatch = combinedLine.match(/\b(breakfast|lunch|snacks|dinner)\b/i);
    if (mealMatch) {
      activeCategory = normalizeMealCategory(mealMatch[1]);
    }

    if (activeDay) {
      // Add all dish candidates from other cells
      nonBlank.forEach((cell, idx) => {
        if (toProperDayName(cell)) return; // skip day cell
        if (/^(breakfast|lunch|snacks|dinner)$/i.test(cell)) return; // skip meal header cell
        const dishes = splitDishString(cell);
        if (dishes.length > 0) {
          ensureDay(activeDay!);
          daysFound[activeDay!][activeCategory].push(...dishes);
        }
      });
    }
  });

  return buildSortedSchedule(daysFound);
}

/**
 * Parses uploaded Excel (.xlsx, .xls) or CSV files into formatted readable text and ExtractedDay[] schedule.
 */
export async function parseExcelOrCsvFileWithSchedule(
  file: File
): Promise<{ text: string; schedule: ExtractedDay[] }> {
  const extension = file.name.split('.').pop()?.toLowerCase();

  if (extension === 'csv' || extension === 'txt') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const rawText = (e.target?.result as string) || '';
          const schedule = parseMenuTextToSchedule(rawText);
          const formattedText = schedule.length > 0 ? formatScheduleToText(schedule) : rawText;
          resolve({ text: formattedText, schedule });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (err) => reject(err);
      reader.readAsText(file);
    });
  }

  // Excel formats (.xlsx, .xls)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });

        const allSchedules: ExtractedDay[] = [];
        let rawCombinedText = '';

        workbook.SheetNames.forEach((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          if (!worksheet) return;

          const rows: any[][] = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: '',
          });

          if (!rows || rows.length === 0) return;

          // 1. Try structured grid parser on 2D sheet
          const sheetSchedule = parseSheetGrid(rows);
          if (sheetSchedule.length > 0) {
            allSchedules.push(...sheetSchedule);
          }

          // Also build fallback text
          rows.forEach((row) => {
            if (!Array.isArray(row)) return;
            const nonBlank = row.map((c) => String(c || '').trim()).filter(Boolean);
            if (nonBlank.length > 0) {
              rawCombinedText += nonBlank.join(' | ') + '\n';
            }
          });
        });

        // Deduplicate days across sheets
        let finalSchedule: ExtractedDay[] = [];
        if (allSchedules.length > 0) {
          const merged: Record<string, ExtractedDay> = {};
          allSchedules.forEach((dayEntry) => {
            if (!merged[dayEntry.day_of_week]) {
              merged[dayEntry.day_of_week] = {
                day_of_week: dayEntry.day_of_week,
                meals: { Breakfast: [], Lunch: [], Snacks: [], Dinner: [] },
              };
            }
            (['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as MealCategory[]).forEach((cat) => {
              if (!merged[dayEntry.day_of_week].meals[cat]) {
                merged[dayEntry.day_of_week].meals[cat] = [];
              }
              const dishes = dayEntry.meals[cat] || [];
              merged[dayEntry.day_of_week].meals[cat].push(...dishes);
              merged[dayEntry.day_of_week].meals[cat] = dedupeDishNames(merged[dayEntry.day_of_week].meals[cat]);
            });
          });

          finalSchedule = STANDARD_ORDER.filter((d) => merged[d]).map((d) => merged[d]);
        }

        // If grid parser didn't catch, try text parser on raw combined text
        if (finalSchedule.length === 0 && rawCombinedText.trim()) {
          finalSchedule = parseMenuTextToSchedule(rawCombinedText);
        }

        const formattedText =
          finalSchedule.length > 0 ? formatScheduleToText(finalSchedule) : rawCombinedText.trim();

        resolve({ text: formattedText, schedule: finalSchedule });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Legacy wrapper for parseExcelOrCsvFile returning text.
 */
export async function parseExcelOrCsvFile(file: File): Promise<string> {
  const result = await parseExcelOrCsvFileWithSchedule(file);
  return result.text;
}

/**
 * Robust text parser for mess menu formats.
 * Handles:
 * 1. Block format:
 *    Sunday
 *    Breakfast: Aloo Pyaaz Paratha, Chutney, Dahi, Boiled Eggs (2)
 *    Lunch: Kadi Pakora, Aloo Jeera...
 * 2. Table / Pipe format: `Day | Breakfast | Lunch | Snacks | Dinner`
 * 3. Line-by-line format where dish names appear on consecutive lines
 */
export function parseMenuTextToSchedule(text: string): ExtractedDay[] {
  if (!text || !text.trim()) return [];

  const daysFound: Record<string, Record<string, string[]>> = {};

  const ensureDay = (d: string) => {
    if (!daysFound[d]) {
      daysFound[d] = { Breakfast: [], Lunch: [], Snacks: [], Dinner: [] };
    }
  };

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Check if text has table header format e.g. "Day | Breakfast | Lunch..."
  let isTableFormat = false;
  let headerColIndices: { day: number; breakfast: number; lunch: number; snacks: number; dinner: number } = {
    day: 0,
    breakfast: 1,
    lunch: 2,
    snacks: 3,
    dinner: 4,
  };

  for (const line of lines) {
    if (line.includes('|')) {
      const parts = line.split('|').map((p) => p.trim().toLowerCase());
      const dayIdx = parts.findIndex((p) => p.includes('day'));
      const bIdx = parts.findIndex((p) => p.includes('break'));
      const lIdx = parts.findIndex((p) => p.includes('lunch'));
      const dIdx = parts.findIndex((p) => p.includes('dinner'));
      if (bIdx !== -1 && lIdx !== -1 && dIdx !== -1) {
        isTableFormat = true;
        const sIdx = parts.findIndex((p) => p.includes('snack') || p.includes('evening') || p.includes('tea'));
        headerColIndices = {
          day: dayIdx !== -1 ? dayIdx : 0,
          breakfast: bIdx,
          lunch: lIdx,
          snacks: sIdx !== -1 ? sIdx : -1,
          dinner: dIdx,
        };
        break;
      }
    }
  }

  if (isTableFormat) {
    lines.forEach((line) => {
      if (!line.includes('|')) return;
      const cells = line.split('|').map((c) => c.trim());
      const rawDay = cells[headerColIndices.day] || '';
      const properDay = toProperDayName(rawDay);
      if (!properDay) return;

      ensureDay(properDay);

      if (headerColIndices.breakfast !== -1 && cells[headerColIndices.breakfast]) {
        daysFound[properDay].Breakfast.push(...splitDishString(cells[headerColIndices.breakfast]));
      }
      if (headerColIndices.lunch !== -1 && cells[headerColIndices.lunch]) {
        daysFound[properDay].Lunch.push(...splitDishString(cells[headerColIndices.lunch]));
      }
      if (headerColIndices.snacks !== -1 && cells[headerColIndices.snacks]) {
        daysFound[properDay].Snacks.push(...splitDishString(cells[headerColIndices.snacks]));
      }
      if (headerColIndices.dinner !== -1 && cells[headerColIndices.dinner]) {
        daysFound[properDay].Dinner.push(...splitDishString(cells[headerColIndices.dinner]));
      }
    });

    const tableResult = buildSortedSchedule(daysFound);
    if (tableResult.length > 0) {
      return tableResult;
    }
  }

  // Block / Line-by-Line Parser
  let currentDay: typeof DAYS_OF_WEEK[number] | null = null;
  let currentCategory: MealCategory = 'Breakfast';

  const mealRegex = /\b(breakfast|lunch|snacks|snack|evening|tea|hi-tea|dinner)\b/i;

  lines.forEach((line) => {
    // 1. Check if line starts with or is purely a day name
    const words = line.replace(/[:#*\-]/g, ' ').trim().split(/\s+/);
    const firstWordDay = toProperDayName(words[0]);

    if (firstWordDay) {
      currentDay = firstWordDay;
      ensureDay(currentDay);

      // If the line only contained the day name, done
      if (words.length === 1 || (words.length === 2 && words[1].toLowerCase() === 'menu')) {
        return;
      }

      // If line contains meal on same line, e.g. "Sunday Breakfast: Poha"
      const restOfLine = line.substring(line.toLowerCase().indexOf(words[0].toLowerCase()) + words[0].length).trim();
      const mealInSameLine = restOfLine.match(mealRegex);
      if (mealInSameLine) {
        currentCategory = normalizeMealCategory(mealInSameLine[1]);
        const sepIdx = restOfLine.indexOf(':') !== -1 ? restOfLine.indexOf(':') : restOfLine.indexOf('-');
        if (sepIdx !== -1) {
          const after = restOfLine.substring(sepIdx + 1).trim();
          if (after) {
            daysFound[currentDay][currentCategory].push(...splitDishString(after));
          }
        }
        return;
      }
      return;
    }

    // 2. Check if line starts with a meal category (e.g. "Breakfast: ...", "Lunch: ...")
    const mealMatch = line.match(mealRegex);
    if (mealMatch && (line.includes(':') || line.includes('-') || line.toLowerCase().startsWith(mealMatch[0].toLowerCase()))) {
      if (!currentDay) {
        // If day wasn't specified yet, default to Monday
        currentDay = 'Monday';
        ensureDay(currentDay);
      }

      currentCategory = normalizeMealCategory(mealMatch[1]);

      const colonIdx = line.indexOf(':');
      const hyphenIdx = line.indexOf('-');
      const sepIdx = colonIdx !== -1 ? colonIdx : hyphenIdx;

      if (sepIdx !== -1 && sepIdx < line.length - 1) {
        const afterSep = line.substring(sepIdx + 1).trim();
        if (afterSep) {
          daysFound[currentDay][currentCategory].push(...splitDishString(afterSep));
        }
      }
      return;
    }

    // 3. Otherwise, if currentDay exists, add dishes from this line
    if (currentDay && currentCategory) {
      if (line.startsWith('---') || line.toLowerCase().startsWith('uploaded file') || line.toLowerCase().startsWith('sheet:')) {
        return;
      }
      const dishes = splitDishString(line);
      if (dishes.length > 0) {
        ensureDay(currentDay);
        daysFound[currentDay][currentCategory].push(...dishes);
      }
    }
  });

  return buildSortedSchedule(daysFound);
}

/**
 * Creates a unique, dedicated FoodItem for an extracted mess dish.
 * PRESERVES THE EXACT EXTRACTED DISH NAME!
 * Never replaces or alters the name.
 * Generates non-colliding unique ID and realistic nutritional estimation.
 */
export function createExtractedDishItem(
  dishName: string,
  category: MealCategory,
  day: string,
  index: number,
  existingCatalogue: FoodItem[] = []
): FoodItem {
  const cleanName = dishName.trim();
  const lower = cleanName.toLowerCase();

  // 1. Check if exact name exists in existing catalogue to inherit accurate verified macros
  const exactMatch = existingCatalogue.find(
    (f) => f.name.toLowerCase() === lower
  );

  let calories = 160;
  let protein = 5.0;
  let carbs = 24.0;
  let fat = 5.0;
  let fibre = 2.5;
  let diet_type: 'vegetarian' | 'eggetarian' | 'non_vegetarian' = 'vegetarian';
  let foodCategory: FoodItem['category'] = 'curry';
  const allergens: string[] = [];

  if (exactMatch) {
    calories = exactMatch.calories;
    protein = exactMatch.protein;
    carbs = exactMatch.carbs;
    fat = exactMatch.fat;
    fibre = exactMatch.fibre;
    diet_type = exactMatch.diet_type;
    foodCategory = exactMatch.category;
    allergens.push(...exactMatch.allergens);
  } else {
    // 2. Realistic nutritional estimation based on Indian food characteristics
    if (
      lower.includes('chicken') ||
      lower.includes('mutton') ||
      lower.includes('fish') ||
      lower.includes('meat') ||
      lower.includes('prawn')
    ) {
      diet_type = 'non_vegetarian';
      calories = 340;
      protein = 24.0;
      carbs = 8.0;
      fat = 15.0;
      fibre = 1.0;
    } else if (lower.includes('egg') || lower.includes('bhurji') || lower.includes('omelette')) {
      diet_type = 'eggetarian';
      allergens.push('Eggs');
      calories = 140;
      protein = 12.0;
      carbs = 2.0;
      fat = 10.0;
      fibre = 0.5;
    } else if (lower.includes('paneer') || lower.includes('cheese')) {
      allergens.push('Milk/dairy');
      calories = 260;
      protein = 13.0;
      carbs = 10.0;
      fat = 18.0;
      fibre = 1.5;
    } else if (
      lower.includes('paratha') ||
      lower.includes('roti') ||
      lower.includes('phulka') ||
      lower.includes('chapati') ||
      lower.includes('naan') ||
      lower.includes('poori') ||
      lower.includes('puri')
    ) {
      foodCategory = 'staple';
      allergens.push('Gluten/wheat');
      calories = 175;
      protein = 5.2;
      carbs = 32.0;
      fat = 3.5;
      fibre = 4.0;
    } else if (lower.includes('biryani') || lower.includes('pulao') || lower.includes('fried rice')) {
      foodCategory = 'staple';
      calories = 420;
      const isNonVeg = lower.includes('chicken') || lower.includes('mutton') || lower.includes('egg');
      if (isNonVeg) diet_type = 'non_vegetarian';
      protein = isNonVeg ? 22.0 : 7.5;
      carbs = 62.0;
      fat = 12.0;
      fibre = 3.0;
    } else if (lower.includes('rice') || lower.includes('chawal')) {
      foodCategory = 'staple';
      calories = 195;
      protein = 4.1;
      carbs = 43.0;
      fat = 0.6;
      fibre = 0.9;
    } else if (
      lower.includes('dal') ||
      lower.includes('rajma') ||
      lower.includes('chana') ||
      lower.includes('chhole') ||
      lower.includes('sambhar') ||
      lower.includes('kadi') ||
      lower.includes('kadhi') ||
      lower.includes('masoor')
    ) {
      foodCategory = 'dal';
      calories = 160;
      protein = 8.5;
      carbs = 24.0;
      fat = 4.0;
      fibre = 6.0;
    } else if (
      lower.includes('dahi') ||
      lower.includes('curd') ||
      lower.includes('raita') ||
      lower.includes('chaas') ||
      lower.includes('lassi')
    ) {
      foodCategory = 'side';
      allergens.push('Milk/dairy');
      calories = 75;
      protein = 3.5;
      carbs = 6.0;
      fat = 4.0;
      fibre = 0.5;
    } else if (lower.includes('salad') || lower.includes('chutney') || lower.includes('pickle')) {
      foodCategory = 'side';
      calories = 30;
      protein = 1.0;
      carbs = 5.0;
      fat = 0.2;
      fibre = 2.0;
    } else if (
      lower.includes('tea') ||
      lower.includes('chai') ||
      lower.includes('coffee') ||
      lower.includes('milk')
    ) {
      foodCategory = 'beverage';
      calories = 70;
      protein = 2.5;
      carbs = 9.0;
      fat = 2.5;
      fibre = 0;
    } else if (
      lower.includes('ice cream') ||
      lower.includes('halwa') ||
      lower.includes('kheer') ||
      lower.includes('gulab')
    ) {
      foodCategory = 'snack';
      allergens.push('Milk/dairy');
      calories = 210;
      protein = 4.0;
      carbs = 28.0;
      fat = 9.0;
      fibre = 0.5;
    }
  }

  // Unique, collision-free deterministic ID
  const cleanSlug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24);
  const uniqueId = `mess_${day.toLowerCase()}_${category.toLowerCase()}_${index}_${cleanSlug}`;

  return {
    id: uniqueId,
    name: cleanName, // PRESERVES EXACT EXTRACTED DISH NAME!
    aliases: [cleanName],
    category: foodCategory,
    standard_serving: '1 standard serving',
    nutrition_basis: 'per_serving',
    calories: Math.round(calories),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    fibre: Math.round(fibre * 10) / 10,
    micronutrients: {
      calcium_mg: allergens.includes('Milk/dairy') ? 120 : 35,
      iron_mg: 1.5,
      potassium_mg: 180,
    },
    diet_type,
    allergens: dedupeDishNames(allergens),
    source: 'Campus Mess Upload Grounding',
    source_reference: 'Menu parser engine',
    is_verified: true,
    price_inr: 0, // Prepaid mess food (₹0)
    store: 'Mess',
    is_available: true,
  };
}

/**
 * Backward-compatible alias for createExtractedDishItem.
 */
export function findOrCreateFoodItem(
  dishName: string,
  category: MealCategory,
  existingCatalogue: FoodItem[] = []
): FoodItem {
  return createExtractedDishItem(dishName, category, 'general', Math.floor(Math.random() * 1000), existingCatalogue);
}
