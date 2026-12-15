export type Gender = 'male' | 'female' | 'prefer_not_to_say';

export type ActivityLevel = 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active';

export type PrimaryGoal = 
  | 'maintain_weight'
  | 'lose_weight'
  | 'gain_weight'
  | 'build_muscle'
  | 'balanced_eating';

export type DietPreference = 'vegetarian' | 'non_vegetarian' | 'eggetarian';

export interface Micronutrients {
  calcium_mg?: number | null;
  iron_mg?: number | null;
  potassium_mg?: number | null;
  sodium_mg?: number | null;
  magnesium_mg?: number | null;
  zinc_mg?: number | null;
  vitamin_c_mg?: number | null;
  vitamin_a_mcg?: number | null;
  vitamin_b12_mcg?: number | null;
  folate_mcg?: number | null;
  vitamin_d_mcg?: number | null;
}

export type UserRole = 'student';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
  age: number;
  sex: Gender;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  goal: string; // Supports manually entered goals evaluated with Gemini Mifflin-St Jeor
  diet_preference: DietPreference;
  allergies: string[];
  custom_allergies?: string[];
  food_likes: string[];
  food_dislikes: string[];
  budget_per_addon_inr: number;
  custom_calorie_target?: number;
  custom_protein_target?: number;
  custom_carbs_target?: number;
  custom_fat_target?: number;
  water_intake_target_glasses?: number;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface DailyTargets {
  calories: number;
  calories_min: number;
  calories_max: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  micronutrients: {
    calcium_mg: number;
    iron_mg: number;
    potassium_mg: number;
    sodium_mg: number;
    magnesium_mg: number;
    zinc_mg: number;
    vitamin_c_mg: number;
    vitamin_a_mcg: number;
    vitamin_b12_mcg: number;
    folate_mcg: number;
    vitamin_d_mcg: number;
  };
}

export type MealCategory =
  | 'Breakfast'
  | 'Lunch'
  | 'Snacks'
  | 'Dinner'
  | 'Pre-Workout'
  | 'Post-Workout'
  | 'Late Night'
  | 'Brunch'
  | (string & {});

export interface FoodItem {
  id: string;
  name: string;
  aliases?: string[];
  category: 'staple' | 'curry' | 'dal' | 'side' | 'beverage' | 'snack' | 'fruit' | 'dairy' | 'protein_supplement';
  standard_serving: string;
  serving_grams?: number;
  nutrition_basis: 'per_serving' | 'per_100g' | 'per_100ml';
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  micronutrients: Micronutrients;
  diet_type: DietPreference;
  allergens: string[];
  source: string;
  source_reference?: string;
  is_verified: boolean;
  serving_assumptions?: string;
  price_inr?: number;
  store?: 'Mess' | 'Canteen' | 'Fresh & Green' | 'Other';
  is_available?: boolean;
}

export interface MealDishSelection {
  food_item: FoodItem;
  portion: number; // 0, 0.5, 1, 1.5, 2 etc.
}

export interface MessMenuMeal {
  category: MealCategory;
  name: string; // e.g. "Special Chicken Biryani Meal"
  dishes: FoodItem[];
  timings?: string;
  image_url?: string;
}

export interface MessMenuDay {
  day_of_week: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  date_str?: string; // e.g. "2026-10-10"
  meals: Record<string, MessMenuMeal>;
}

export interface ConsumedFoodItem {
  id: string;
  name: string;
  store: 'Mess' | 'Canteen' | 'Fresh & Green' | 'Other';
  portion: number;
  standard_serving: string;
  price_inr: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  micronutrients: Micronutrients;
}

export interface LoggedMeal {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  meal_category: MealCategory;
  mess_base_name: string;
  foods: ConsumedFoodItem[];
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  total_fibre: number;
  total_micronutrients: Micronutrients;
  additional_cost_inr: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface FoodMappingItem {
  id: string;
  dish_name: string;
  suggested_food_id: string;
  suggested_food_name: string;
  confidence: number;
  source: string;
  is_verified: boolean;
  status: 'pending' | 'accepted' | 'rejected' | 'custom_mapped';
}

export interface RecommendationOption {
  id: string;
  title: string;
  base_meal: MessMenuMeal;
  add_ons: {
    item: FoodItem;
    portion: number;
  }[];
  portion_adjustments: {
    dish_id: string;
    portion: number;
  }[];
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    micronutrients: Micronutrients;
    additional_cost_inr: number;
  };
  projected_daily: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
  };
  explanation: string;
  score: number;
  badges: string[];
}
