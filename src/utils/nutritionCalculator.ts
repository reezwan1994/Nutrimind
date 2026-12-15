import { DailyTargets, Micronutrients, UserProfile, ConsumedFoodItem, FoodItem } from '../types/nutrition';

/**
 * Calculates user BMR using the Mifflin-St Jeor equation.
 */
export function calculateBMR(
  weight_kg: number,
  height_cm: number,
  age: number,
  sex: 'male' | 'female' | 'prefer_not_to_say'
): number {
  if (!weight_kg || !height_cm || !age) return 1600; // safe baseline fallback

  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  if (sex === 'male') {
    return Math.round(base + 5);
  } else if (sex === 'female') {
    return Math.round(base - 161);
  } else {
    // Unspecified: neutral average
    return Math.round(base - 78);
  }
}

/**
 * Activity multipliers
 */
export const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
};

/**
 * Evaluates goal adjustment based on standard Mifflin-St Jeor sports nutrition guidelines.
 * Works with both enum identifiers and free-form natural language goals.
 */
export function getGoalAdjustmentFromText(goalText: string = ''): {
  calorieAdjustment: number;
  proteinFactor: number; // g per kg body weight
  fatPercent: number; // percentage of calories from fat
  label: string;
} {
  const text = goalText.toLowerCase();

  if (text.includes('lose') || text.includes('loss') || text.includes('cut') || text.includes('shred') || text.includes('lean down') || text.includes('deficit')) {
    return {
      calorieAdjustment: -400,
      proteinFactor: 1.8,
      fatPercent: 0.25,
      label: 'Weight Loss / Caloric Deficit',
    };
  } else if (text.includes('gain') || text.includes('bulk') || text.includes('surplus') || text.includes('mass')) {
    return {
      calorieAdjustment: 350,
      proteinFactor: 1.7,
      fatPercent: 0.28,
      label: 'Weight Gain / Caloric Surplus',
    };
  } else if (text.includes('muscle') || text.includes('hypertrophy') || text.includes('strength') || text.includes('body recomposition') || text.includes('recomp')) {
    return {
      calorieAdjustment: 150,
      proteinFactor: 2.0,
      fatPercent: 0.26,
      label: 'Muscle Building / High Protein',
    };
  } else if (text.includes('endurance') || text.includes('running') || text.includes('stamina') || text.includes('athlete') || text.includes('marathon')) {
    return {
      calorieAdjustment: 200,
      proteinFactor: 1.5,
      fatPercent: 0.24,
      label: 'Endurance & Stamina',
    };
  } else if (text.includes('keto') || text.includes('low carb')) {
    return {
      calorieAdjustment: -200,
      proteinFactor: 1.8,
      fatPercent: 0.60,
      label: 'Low Carb / High Fat',
    };
  } else {
    return {
      calorieAdjustment: 0,
      proteinFactor: 1.4,
      fatPercent: 0.27,
      label: 'Balanced Healthy Eating / Maintenance',
    };
  }
}

/**
 * Calculates complete daily nutrition targets based on Mifflin-St Jeor scientific formulas.
 */
export function calculateDailyTargets(profile: Partial<UserProfile>): DailyTargets {
  const weight = profile.weight_kg || 70;
  const height = profile.height_cm || 175;
  const age = profile.age || 24;
  const sex = profile.sex || 'male';
  const activity = profile.activity_level || 'moderately_active';
  const goal = profile.goal || 'build_muscle';

  const bmr = calculateBMR(weight, height, age, sex);
  const activityMult = ACTIVITY_MULTIPLIERS[activity] || 1.55;
  const tdee = Math.round(bmr * activityMult);

  // Goal adjustment derived from Mifflin-St Jeor formula
  const goalConfig = getGoalAdjustmentFromText(goal);

  const targetCalories = profile.custom_calorie_target || Math.round(tdee + goalConfig.calorieAdjustment);
  const minCalories = targetCalories - 200;
  const maxCalories = targetCalories + 200;

  // Protein calculation
  const targetProtein = profile.custom_protein_target || Math.round(weight * goalConfig.proteinFactor);
  const proteinCalories = targetProtein * 4;

  // Fat calculation (respects custom override or % of calories)
  const defaultFatCalories = targetCalories * goalConfig.fatPercent;
  const targetFat = profile.custom_fat_target !== undefined && profile.custom_fat_target > 0
    ? profile.custom_fat_target
    : Math.round(defaultFatCalories / 9);
  const fatCalories = targetFat * 9;

  // Carbs calculation (respects custom override or remainder of calories)
  const remainingCalories = Math.max(targetCalories - proteinCalories - fatCalories, 100);
  const targetCarbs = profile.custom_carbs_target !== undefined && profile.custom_carbs_target > 0
    ? profile.custom_carbs_target
    : Math.round(remainingCalories / 4);

  // Fibre (14g per 1000 kcal)
  const targetFibre = Math.round((targetCalories / 1000) * 14);

  // Standard ICMR-NIN Recommended Dietary Allowance (RDA) reference values
  const micronutrients = {
    calcium_mg: 1000,
    iron_mg: 17,
    potassium_mg: 3500,
    sodium_mg: 2000,
    magnesium_mg: 400,
    zinc_mg: 12,
    vitamin_c_mg: 80,
    vitamin_a_mcg: 800,
    vitamin_b12_mcg: 2.2,
    folate_mcg: 300,
    vitamin_d_mcg: 15,
  };

  return {
    calories: targetCalories,
    calories_min: minCalories,
    calories_max: maxCalories,
    protein_g: targetProtein,
    carbs_g: targetCarbs,
    fat_g: targetFat,
    fibre_g: targetFibre,
    micronutrients,
  };
}

/**
 * Reusable nutrient calculation for a single food item with given portion.
 * Safely preserves null (unavailable) data.
 */
export function calculateItemNutrients(item: FoodItem, portion: number): ConsumedFoodItem {
  const mult = Math.max(0, portion);

  const scaleMicro = (val?: number | null): number | null => {
    if (val === undefined || val === null) return null;
    return Math.round(val * mult * 10) / 10;
  };

  const micros: Micronutrients = {
    calcium_mg: scaleMicro(item.micronutrients.calcium_mg),
    iron_mg: scaleMicro(item.micronutrients.iron_mg),
    potassium_mg: scaleMicro(item.micronutrients.potassium_mg),
    sodium_mg: scaleMicro(item.micronutrients.sodium_mg),
    magnesium_mg: scaleMicro(item.micronutrients.magnesium_mg),
    zinc_mg: scaleMicro(item.micronutrients.zinc_mg),
    vitamin_c_mg: scaleMicro(item.micronutrients.vitamin_c_mg),
    vitamin_a_mcg: scaleMicro(item.micronutrients.vitamin_a_mcg),
    vitamin_b12_mcg: scaleMicro(item.micronutrients.vitamin_b12_mcg),
    folate_mcg: scaleMicro(item.micronutrients.folate_mcg),
    vitamin_d_mcg: scaleMicro(item.micronutrients.vitamin_d_mcg),
  };

  return {
    id: item.id,
    name: item.name,
    store: item.store || 'Mess',
    portion: mult,
    standard_serving: item.standard_serving,
    price_inr: Math.round((item.price_inr || 0) * mult),
    calories: Math.round(item.calories * mult),
    protein: Math.round(item.protein * mult * 10) / 10,
    carbs: Math.round(item.carbs * mult * 10) / 10,
    fat: Math.round(item.fat * mult * 10) / 10,
    fibre: Math.round(item.fibre * mult * 10) / 10,
    micronutrients: micros,
  };
}

/**
 * Sums a list of consumed food items into totals.
 * Handles missing micronutrient values explicitly (if all null -> null, otherwise sum available).
 */
export function calculateMealTotals(consumedItems: ConsumedFoodItem[]) {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fibre = 0;
  let additional_cost_inr = 0;

  const microKeys: (keyof Micronutrients)[] = [
    'calcium_mg',
    'iron_mg',
    'potassium_mg',
    'sodium_mg',
    'magnesium_mg',
    'zinc_mg',
    'vitamin_c_mg',
    'vitamin_a_mcg',
    'vitamin_b12_mcg',
    'folate_mcg',
    'vitamin_d_mcg',
  ];

  const microSums: Micronutrients = {};

  microKeys.forEach((key) => {
    let hasValue = false;
    let sum = 0;
    consumedItems.forEach((item) => {
      const val = item.micronutrients[key];
      if (val !== null && val !== undefined) {
        hasValue = true;
        sum += val;
      }
    });
    microSums[key] = hasValue ? Math.round(sum * 10) / 10 : null;
  });

  consumedItems.forEach((item) => {
    calories += item.calories;
    protein += item.protein;
    carbs += item.carbs;
    fat += item.fat;
    fibre += item.fibre;
    // Mess base is free (prepaid); store add-ons contribute to cost
    if (item.store !== 'Mess') {
      additional_cost_inr += item.price_inr;
    }
  });

  return {
    calories: Math.round(calories),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    fibre: Math.round(fibre * 10) / 10,
    micronutrients: microSums,
    additional_cost_inr: Math.round(additional_cost_inr),
  };
}

/**
 * Calculates remaining nutrients and percentage against target.
 * Never gives misleading negative remaining; flags excess clearly.
 */
export function calculateNutrientProgress(consumed: number, target: number) {
  const remaining = Math.max(0, target - consumed);
  const excess = consumed > target ? Math.round((consumed - target) * 10) / 10 : 0;
  const percentage = target > 0 ? Math.round((consumed / target) * 100) : 0;

  return {
    consumed: Math.round(consumed * 10) / 10,
    target,
    remaining: Math.round(remaining * 10) / 10,
    excess,
    percentage,
    isExcess: consumed > target,
  };
}
