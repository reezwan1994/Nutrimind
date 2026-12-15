import {
  DailyTargets,
  FoodItem,
  MessMenuMeal,
  RecommendationOption,
  UserProfile,
} from '../types/nutrition';
import { calculateItemNutrients, calculateMealTotals } from './nutritionCalculator';

export interface RecommendationEngineInput {
  base_meal: MessMenuMeal;
  available_store_items: FoodItem[];
  user_profile: UserProfile;
  daily_targets: DailyTargets;
  logged_today_totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    cost: number;
  };
}

/**
 * Checks if a food item violates the user's dietary preference.
 */
function isDietCompatible(dietType: FoodItem['diet_type'], userPref: UserProfile['diet_preference']): boolean {
  if (userPref === 'vegetarian') {
    return dietType === 'vegetarian';
  }
  if (userPref === 'eggetarian') {
    return dietType === 'vegetarian' || dietType === 'eggetarian';
  }
  return true; // non_vegetarian allows all
}

/**
 * Checks if a food item violates the user's allergy constraints.
 */
function hasAllergenConflict(item: FoodItem, profile: UserProfile): boolean {
  const userAllergens = [
    ...(profile.allergies || []),
    ...(profile.custom_allergies || []),
  ].map((a) => a.toLowerCase().trim());

  if (userAllergens.length === 0) return false;

  // Check item explicit allergens
  const itemAllergens = (item.allergens || []).map((a) => a.toLowerCase().trim());
  const hasDirectAllergen = itemAllergens.some((allergen) =>
    userAllergens.some((ua) => allergen.includes(ua) || ua.includes(allergen))
  );

  if (hasDirectAllergen) return true;

  // Check item name / aliases against user allergens (e.g., peanut, egg, milk, seafood)
  const itemName = (item.name + ' ' + (item.aliases || []).join(' ')).toLowerCase();
  const nameTrigger = userAllergens.some((ua) => ua.length > 2 && itemName.includes(ua));

  return nameTrigger;
}

/**
 * Deterministic recommendation engine.
 * Generates combinations of base mess meal + 0, 1, or 2 add-ons.
 * Strictly enforces allergies, dietary preference, budget, and availability.
 */
export function generateRecommendations(input: RecommendationEngineInput): RecommendationOption[] {
  const {
    base_meal,
    available_store_items,
    user_profile,
    daily_targets,
    logged_today_totals,
  } = input;

  const budgetLimit = user_profile.budget_per_addon_inr || 50;

  // 1. Filter valid store add-ons
  const validAddons = available_store_items.filter((item) => {
    // Availability check
    if (item.is_available === false) return false;

    // Dietary preference check
    if (!isDietCompatible(item.diet_type, user_profile.diet_preference)) return false;

    // Allergy check (STRICT: never bypass)
    if (hasAllergenConflict(item, user_profile)) return false;

    // Single item budget check
    if ((item.price_inr || 0) > budgetLimit) return false;

    return true;
  });

  // Check base mess dishes for allergies (if base mess has allergen, flag)
  const safeBaseDishes = base_meal.dishes.filter(
    (dish) => !hasAllergenConflict(dish, user_profile)
  );

  // 2. Build candidate add-on sets:
  // - 0 add-ons (Prepaid mess meal only)
  // - 1 add-on
  // - 2 add-ons (different items or 2 portions of 1 item)
  type AddonCandidate = { item: FoodItem; portion: number }[];
  const candidateAddonSets: AddonCandidate[] = [];

  // Option: 0 add-ons
  candidateAddonSets.push([]);

  // Option: 1 add-on
  for (const item of validAddons) {
    if ((item.price_inr || 0) <= budgetLimit) {
      candidateAddonSets.push([{ item, portion: 1 }]);
    }
  }

  // Option: 2 add-ons (pairwise combinations)
  for (let i = 0; i < validAddons.length; i++) {
    for (let j = i; j < validAddons.length; j++) {
      const itemA = validAddons[i];
      const itemB = validAddons[j];

      const cost = (itemA.price_inr || 0) + (itemB.price_inr || 0);
      if (cost <= budgetLimit) {
        if (i === j) {
          candidateAddonSets.push([{ item: itemA, portion: 2 }]);
        } else {
          candidateAddonSets.push([
            { item: itemA, portion: 1 },
            { item: itemB, portion: 1 },
          ]);
        }
      }
    }
  }

  // 3. Score each candidate
  const remainingProtein = Math.max(0, daily_targets.protein_g - logged_today_totals.protein);
  const remainingCalories = Math.max(0, daily_targets.calories - logged_today_totals.calories);
  const remainingFibre = Math.max(0, daily_targets.fibre_g - logged_today_totals.fibre);

  const scoredOptions: RecommendationOption[] = [];

  candidateAddonSets.forEach((addons, index) => {
    // Build consumed items
    const consumedList = [
      ...safeBaseDishes.map((dish) => calculateItemNutrients(dish, 1)),
      ...addons.map((a) => calculateItemNutrients(a.item, a.portion)),
    ];

    const mealTotals = calculateMealTotals(consumedList);

    // Skip if exceeding budget
    if (mealTotals.additional_cost_inr > budgetLimit) return;

    // Projected daily
    const projectedDaily = {
      calories: logged_today_totals.calories + mealTotals.calories,
      protein: Math.round((logged_today_totals.protein + mealTotals.protein) * 10) / 10,
      carbs: Math.round((logged_today_totals.carbs + mealTotals.carbs) * 10) / 10,
      fat: Math.round((logged_today_totals.fat + mealTotals.fat) * 10) / 10,
      fibre: Math.round((logged_today_totals.fibre + mealTotals.fibre) * 10) / 10,
    };

    // Calculate score based on user goal and targets
    let score = 50;
    const badges: string[] = [];

    // Protein contribution score
    if (user_profile.goal === 'build_muscle') {
      score += mealTotals.protein * 2.2;
      if (mealTotals.protein >= 30) badges.push('High Protein (30g+)');
    } else if (user_profile.goal === 'lose_weight') {
      score += mealTotals.protein * 1.5;
      score += mealTotals.fibre * 2.0;
      // Penalize excessive calories
      if (mealTotals.calories > 650) score -= (mealTotals.calories - 650) * 0.1;
      else badges.push('Calorie Conscious');
    } else {
      score += mealTotals.protein * 1.2;
      score += mealTotals.fibre * 1.2;
    }

    // Fibre bonus
    if (mealTotals.fibre >= 6) {
      score += 10;
      badges.push('High Fibre');
    }

    // Likes & Dislikes
    addons.forEach((a) => {
      const name = a.item.name.toLowerCase();
      if (user_profile.food_likes?.some((like) => name.includes(like.toLowerCase()))) {
        score += 15;
        badges.push('Matches Your Favorites');
      }
      if (user_profile.food_dislikes?.some((dislike) => name.includes(dislike.toLowerCase()))) {
        score -= 25;
      }
    });

    // Cost efficiency bonus (more nutrients per rupee)
    if (mealTotals.additional_cost_inr === 0) {
      score += 12; // Zero cost option
      badges.push('Prepaid Mess Only (₹0)');
    } else {
      const proteinPerRupee = mealTotals.protein / Math.max(1, mealTotals.additional_cost_inr);
      score += Math.min(20, proteinPerRupee * 10);
      if (mealTotals.additional_cost_inr <= 20) {
        badges.push('Budget Friendly');
      }
    }

    // Generate clear, deterministic explanation
    let title = 'Balanced Mess Choice';
    let explanation = `Standard mess meal containing ${safeBaseDishes.map((d) => d.name).join(', ')}.`;

    if (addons.length === 0) {
      title = 'Prepaid Mess Meal (Zero Extra Cost)';
      explanation = `Nutritious base meal included with your campus mess subscription. Provides ${mealTotals.calories} kcal and ${mealTotals.protein}g protein without spending extra INR.`;
    } else if (addons.length === 1) {
      title = `${addons[0].item.name} Boost`;
      explanation = `Pairs your mess meal with ${addons[0].portion}x ${addons[0].item.name} (₹${addons[0].item.price_inr}) to add +${Math.round(addons[0].item.protein * addons[0].portion)}g protein and +${Math.round(addons[0].item.calories * addons[0].portion)} kcal.`;
    } else {
      title = `Power Combo: ${addons.map((a) => a.item.name).join(' + ')}`;
      explanation = `Combines mess base with ${addons[0].item.name} and ${addons[1].item.name} for an optimal nutrient boost of ${mealTotals.protein}g protein at ₹${mealTotals.additional_cost_inr}.`;
    }

    scoredOptions.push({
      id: `rec_opt_${index}_${addons.map((a) => a.item.id).join('_') || 'base'}`,
      title,
      base_meal,
      add_ons: addons,
      portion_adjustments: safeBaseDishes.map((d) => ({ dish_id: d.id, portion: 1 })),
      totals: mealTotals,
      projected_daily: projectedDaily,
      explanation,
      score: Math.round(score),
      badges: Array.from(new Set(badges)).slice(0, 3),
    });
  });

  // Sort descending by score
  scoredOptions.sort((a, b) => b.score - a.score);

  // Pick top 3 diverse options (e.g. 1 high protein, 1 budget/zero cost, 1 balanced)
  const topResults: RecommendationOption[] = [];
  const zeroCostOption = scoredOptions.find((o) => o.totals.additional_cost_inr === 0);
  const bestScored = scoredOptions[0];

  if (bestScored) topResults.push(bestScored);

  if (zeroCostOption && !topResults.some((r) => r.id === zeroCostOption.id)) {
    topResults.push(zeroCostOption);
  }

  // Fill remaining slots up to 3 with highest non-duplicate score
  for (const opt of scoredOptions) {
    if (topResults.length >= 3) break;
    if (!topResults.some((r) => r.id === opt.id)) {
      topResults.push(opt);
    }
  }

  return topResults;
}
