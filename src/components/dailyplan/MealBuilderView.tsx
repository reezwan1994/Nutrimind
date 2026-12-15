import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Check,
  Send,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  Info,
  DollarSign,
  Flame,
  Leaf,
  Calendar,
  Save,
  MessageSquare,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  DailyTargets,
  FoodItem,
  LoggedMeal,
  MealCategory,
  MessMenuDay,
  MessMenuMeal,
  RecommendationOption,
  UserProfile,
  ConsumedFoodItem,
} from '../../types/nutrition';
import {
  calculateItemNutrients,
  calculateMealTotals,
} from '../../utils/nutritionCalculator';
import { generateRecommendations } from '../../utils/recommendationEngine';
import { getDayOfWeekFromDateString } from '../../utils/menuParser';
import {
  parseServingSize,
  formatStandardServingSize,
  ParsedServingSize,
} from '../../utils/servingSizeFormatter';
import {
  getSavedCustomServingSizes,
  saveCustomServingSize,
  resetCustomServingSize,
  getSavedCustomMeals,
  saveCustomMeal,
  removeCustomMeal,
  subscribeToStorage,
  CustomServingSize,
} from '../../services/storageService';
import { fetchWithRetry } from '../../utils/apiClient';

export { formatStandardServingSize };

interface MealBuilderViewProps {
  userProfile: UserProfile;
  dailyTargets: DailyTargets;
  messMenu: Record<string, MessMenuDay>;
  storeItems: FoodItem[];
  loggedMeals: LoggedMeal[];
  selectedDate: string;
  onDateChange: (date: string) => void;
  onSaveMeal: (meal: LoggedMeal) => void;
  initialCategory?: MealCategory;
  initialEditMealId?: string;
  onNavigate: (view: string) => void;
}

export const MealBuilderView: React.FC<MealBuilderViewProps> = ({
  userProfile,
  dailyTargets,
  messMenu,
  storeItems,
  loggedMeals,
  selectedDate,
  onDateChange,
  onSaveMeal,
  initialCategory = 'Dinner',
  initialEditMealId,
  onNavigate,
}) => {
  const [category, setCategory] = useState<MealCategory>(initialCategory);
  const [editingMealId, setEditingMealId] = useState<string | null>(
    initialEditMealId || null
  );

  // Day of week calculated safely from date string
  const dayName = getDayOfWeekFromDateString(selectedDate);
  const publishedDays = useMemo(() => Object.keys(messMenu), [messMenu]);

  // Optional manual day switcher when user wants to plan for a specific published day
  const [selectedMessDayOverride, setSelectedMessDayOverride] = useState<string | null>(null);

  const activeMessDay = useMemo(() => {
    if (selectedMessDayOverride && messMenu[selectedMessDayOverride]) {
      return selectedMessDayOverride;
    }
    if (messMenu[dayName]) {
      return dayName;
    }
    return publishedDays[0] || 'Monday';
  }, [selectedMessDayOverride, messMenu, dayName, publishedDays]);

  const dayMenu = messMenu[activeMessDay];

  // Additional / Custom Meals State (User Request #1)
  const [customMeals, setCustomMeals] = useState<string[]>([]);
  const [isAddMealModalOpen, setIsAddMealModalOpen] = useState(false);
  const [newMealNameInput, setNewMealNameInput] = useState('');
  const [customMealDishes, setCustomMealDishes] = useState<Record<string, FoodItem[]>>({});
  const [isMessImportModalOpen, setIsMessImportModalOpen] = useState(false);

  useEffect(() => {
    setCustomMeals(getSavedCustomMeals());
    const unsubscribe = subscribeToStorage(() => {
      setCustomMeals(getSavedCustomMeals());
    });
    return () => unsubscribe();
  }, []);

  const allCategories = useMemo(() => {
    const standard = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
    const unique = new Set([...standard, ...customMeals]);
    return Array.from(unique);
  }, [customMeals]);

  const isCustomCategory = !['Breakfast', 'Lunch', 'Snacks', 'Dinner'].includes(category);

  // Available dishes across all today's mess meals for importing into custom meals
  const allTodayMessDishes = useMemo(() => {
    if (!dayMenu) return [];
    const seen = new Set<string>();
    const list: FoodItem[] = [];
    Object.values(dayMenu.meals).forEach((meal) => {
      meal.dishes.forEach((d) => {
        const key = d.name.trim().toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push(d);
        }
      });
    });
    return list;
  }, [dayMenu]);

  const currentMessMeal: MessMenuMeal = useMemo(() => {
    if (dayMenu?.meals[category]) {
      return dayMenu.meals[category];
    }
    return {
      category,
      name: `${category} Meal`,
      dishes: customMealDishes[category] || [],
    };
  }, [dayMenu, category, customMealDishes]);

  // Deduplicate dishes by name so no repetitive items are ever shown in Prepaid Mess Base
  const uniqueMessDishes = useMemo(() => {
    const seen = new Set<string>();
    const out: FoodItem[] = [];
    (currentMessMeal?.dishes || []).forEach((d) => {
      const cleanName = d.name.trim();
      const key = cleanName.toLowerCase();
      if (cleanName && !seen.has(key)) {
        seen.add(key);
        out.push(d);
      }
    });
    return out;
  }, [currentMessMeal]);

  const handleAddCustomMeal = (mealName: string) => {
    const trimmed = mealName.trim();
    if (!trimmed) return;
    const updated = saveCustomMeal(trimmed);
    setCustomMeals(updated);
    setCategory(trimmed);
    setNewMealNameInput('');
    setIsAddMealModalOpen(false);
  };

  const handleRemoveCustomMeal = (mealName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = removeCustomMeal(mealName);
    setCustomMeals(updated);
    if (category === mealName) {
      setCategory('Breakfast');
    }
  };

  const handleAddMessDishToCustomMeal = (dish: FoodItem) => {
    setCustomMealDishes((prev) => {
      const current = prev[category] || [];
      if (current.some((d) => d.id === dish.id)) return prev;
      return {
        ...prev,
        [category]: [...current, dish],
      };
    });
    setDishPortions((prev) => ({
      ...prev,
      [dish.id]: prev[dish.id] || 1.0,
    }));
  };

  const handleRemoveMessDishFromCustomMeal = (dishId: string) => {
    setCustomMealDishes((prev) => {
      const current = prev[category] || [];
      return {
        ...prev,
        [category]: current.filter((d) => d.id !== dishId),
      };
    });
    setDishPortions((prev) => {
      const copy = { ...prev };
      delete copy[dishId];
      return copy;
    });
  };

  // State for base dishes portions: map dish.id -> portion number
  const [dishPortions, setDishPortions] = useState<Record<string, number>>({});

  // State for selected store add-ons: list of { item: FoodItem, portion: number }
  const [selectedAddons, setSelectedAddons] = useState<
    { item: FoodItem; portion: number }[]
  >([]);

  // Add store item selector modal state
  const [isAddonModalOpen, setIsAddonModalOpen] = useState(false);
  const [addonSearch, setAddonSearch] = useState('');
  const [addonStoreFilter, setAddonStoreFilter] = useState<string>('all');

  // Meal notes
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Custom serving sizes saved by user
  const [customServingSizes, setCustomServingSizes] = useState<Record<string, CustomServingSize>>({});

  useEffect(() => {
    setCustomServingSizes(getSavedCustomServingSizes());
    const unsubscribe = subscribeToStorage(() => {
      setCustomServingSizes(getSavedCustomServingSizes());
    });
    return () => unsubscribe();
  }, []);

  // Standard serving size editor state
  const [editingServingItem, setEditingServingItem] = useState<FoodItem | null>(null);
  const [servingEditAmount, setServingEditAmount] = useState<number>(100);
  const [servingEditUnit, setServingEditUnit] = useState<'gm' | 'ml'>('gm');
  const [servingEditDescriptor, setServingEditDescriptor] = useState<string>('');

  const handleOpenServingEditor = (item: FoodItem) => {
    const custom = customServingSizes[item.id];
    if (custom) {
      setServingEditAmount(custom.amount);
      setServingEditUnit(custom.unit);
      setServingEditDescriptor(custom.descriptor || '');
    } else {
      const parsed = parseServingSize(item.standard_serving, item.serving_grams, item.category, item.name);
      setServingEditAmount(parsed.amount);
      setServingEditUnit(parsed.unit);
      setServingEditDescriptor(parsed.descriptor || '');
    }
    setEditingServingItem(item);
  };

  const handleSaveServingSize = () => {
    if (!editingServingItem) return;
    saveCustomServingSize(editingServingItem.id, {
      amount: Math.max(1, servingEditAmount),
      unit: servingEditUnit,
      descriptor: servingEditDescriptor.trim() || undefined,
    });
    setEditingServingItem(null);
  };

  const handleResetServingSize = () => {
    if (!editingServingItem) return;
    resetCustomServingSize(editingServingItem.id);
    setEditingServingItem(null);
  };

  // Helper to format item serving with custom override
  const formatItemServing = (item: FoodItem): string => {
    const custom = customServingSizes[item.id];
    return formatStandardServingSize(
      item.standard_serving,
      item.serving_grams,
      item.category,
      item.name,
      custom ? { amount: custom.amount, unit: custom.unit, descriptor: custom.descriptor } : undefined
    );
  };

  // Returns effective item with scaled nutrients if standard serving was customized
  const getEffectiveItem = (item: FoodItem): FoodItem => {
    const custom = customServingSizes[item.id];
    if (!custom) return item;
    const originalParsed = parseServingSize(item.standard_serving, item.serving_grams, item.category, item.name);
    const ratio = originalParsed.amount > 0 ? custom.amount / originalParsed.amount : 1;
    return {
      ...item,
      standard_serving: custom.formatted,
      serving_grams: custom.unit === 'gm' ? custom.amount : item.serving_grams,
      calories: Math.round(item.calories * ratio),
      protein: Math.round(item.protein * ratio * 10) / 10,
      carbs: Math.round(item.carbs * ratio * 10) / 10,
      fat: Math.round(item.fat * ratio * 10) / 10,
      fibre: Math.round(item.fibre * ratio * 10) / 10,
    };
  };

  // AI Advisor conversation state
  const [advisorQuery, setAdvisorQuery] = useState('');
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorResponses, setAdvisorResponses] = useState<
    { role: 'user' | 'assistant'; text: string }[]
  >([
    {
      role: 'assistant',
      text: `Hello ${userProfile.name.split(' ')[0]}! I'm your Campus Nutrition Advisor. I can explain recommendations, help you hit your protein goals, or find cost-effective add-ons without violating your allergies.`,
    },
  ]);

  // Load existing meal if editing
  useEffect(() => {
    if (editingMealId) {
      const existing = loggedMeals.find((m) => m.id === editingMealId);
      if (existing) {
        setCategory(existing.meal_category);
        setNotes(existing.notes || '');

        const portions: Record<string, number> = {};
        const addons: { item: FoodItem; portion: number }[] = [];

        existing.foods.forEach((food) => {
          if (food.store === 'Mess') {
            portions[food.id] = food.portion;
          } else {
            const foundStore = storeItems.find((s) => s.id === food.id);
            if (foundStore) {
              addons.push({ item: foundStore, portion: food.portion });
            }
          }
        });

        setDishPortions(portions);
        setSelectedAddons(addons);
      }
    } else {
      // Default initial portions: 1.0 for each unique dish in mess meal
      const initial: Record<string, number> = {};
      uniqueMessDishes.forEach((d) => {
        initial[d.id] = 1.0;
      });
      setDishPortions(initial);
      setSelectedAddons([]);
      setNotes('');
    }
  }, [editingMealId, category, activeMessDay, uniqueMessDishes]);

  // Suggested Mealwise Nutrition State (User Request #2)
  interface SuggestedMealNutrition {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fibre_g: number;
    mealSharePercentage: number;
    guidance: string;
    coachingTip: string;
  }

  const getFallbackSuggestedNutrition = (cat: string): SuggestedMealNutrition => {
    const totalCal = dailyTargets.calories || 2000;
    const totalProt = dailyTargets.protein_g || 100;
    const totalCarb = dailyTargets.carbs_g || 250;
    const totalFat = dailyTargets.fat_g || 65;
    const totalFibre = dailyTargets.fibre_g || 28;

    const distributions: Record<string, { pct: number; protFactor: number; guidance: string; tip: string }> = {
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

    const matched = distributions[cat] || {
      pct: Math.min(0.3, Math.max(0.1, 1 / Math.max(1, allCategories.length))),
      protFactor: Math.min(0.3, Math.max(0.1, 1 / Math.max(1, allCategories.length))),
      guidance: `${cat} delivers targeted nutrition calibrated for your daily caloric plan.`,
      tip: 'Maintain balanced protein and hydration.',
    };

    return {
      calories: Math.round(totalCal * matched.pct),
      protein_g: Math.round(totalProt * matched.protFactor * 10) / 10,
      carbs_g: Math.round(totalCarb * matched.pct * 10) / 10,
      fat_g: Math.round(totalFat * matched.pct * 10) / 10,
      fibre_g: Math.round(totalFibre * matched.pct * 10) / 10,
      mealSharePercentage: Math.round(matched.pct * 100),
      guidance: matched.guidance,
      coachingTip: matched.tip,
    };
  };

  const [suggestedMealNutrition, setSuggestedMealNutrition] = useState<SuggestedMealNutrition>(() =>
    getFallbackSuggestedNutrition(category)
  );
  const [isMealwiseAiLoading, setIsMealwiseAiLoading] = useState(false);

  // Fetch Gemini mealwise suggested targets whenever meal category changes
  const fetchGeminiMealTargets = async () => {
    setIsMealwiseAiLoading(true);
    try {
      const data = await fetchWithRetry('/api/gemini/mealwise-nutrition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mealCategory: category,
          userProfile,
          dailyTargets,
          allMealCategories: allCategories,
        }),
      });

      if (data && data.data) {
        setSuggestedMealNutrition(data.data);
      }
    } catch (e) {
      // Fallback stays active
    } finally {
      setIsMealwiseAiLoading(false);
    }
  };

  const lastFetchedMealNutritionKey = React.useRef<string>('');

  useEffect(() => {
    const key = `${category}_${dailyTargets?.calories || 2000}_${dailyTargets?.protein_g || 100}_${allCategories.length}`;
    setSuggestedMealNutrition(getFallbackSuggestedNutrition(category));
    if (lastFetchedMealNutritionKey.current === key) return;
    lastFetchedMealNutritionKey.current = key;
    fetchGeminiMealTargets();
  }, [category, dailyTargets?.calories, dailyTargets?.protein_g, allCategories.length]);

  // When changing category, reset if not in edit mode
  const handleCategoryChange = (cat: MealCategory) => {
    setCategory(cat);
    setEditingMealId(null);
    const newMeal = dayMenu?.meals[cat];
    const initial: Record<string, number> = {};
    const seen = new Set<string>();
    const dishesToSet = newMeal?.dishes || customMealDishes[cat] || [];
    dishesToSet.forEach((d) => {
      const key = d.name.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        initial[d.id] = 1.0;
      }
    });
    setDishPortions(initial);
    setSelectedAddons([]);
  };

  // Convert current selections to ConsumedFoodItem[]
  const currentConsumedItems: ConsumedFoodItem[] = useMemo(() => {
    const list: ConsumedFoodItem[] = [];

    // Base mess dishes (from unique deduplicated list)
    uniqueMessDishes.forEach((dish) => {
      const portion = dishPortions[dish.id] !== undefined ? dishPortions[dish.id] : 1;
      if (portion > 0) {
        list.push(calculateItemNutrients(getEffectiveItem(dish), portion));
      }
    });

    // Add-ons
    selectedAddons.forEach((addon) => {
      if (addon.portion > 0) {
        list.push(calculateItemNutrients(getEffectiveItem(addon.item), addon.portion));
      }
    });

    return list;
  }, [uniqueMessDishes, dishPortions, selectedAddons, customServingSizes]);

  // Live meal totals
  const liveTotals = useMemo(() => {
    return calculateMealTotals(currentConsumedItems);
  }, [currentConsumedItems]);

  // Compute today's intake logged so far (excluding current meal if editing)
  const todayLoggedTotals = useMemo(() => {
    const relevant = loggedMeals.filter(
      (m) => m.date === selectedDate && m.id !== editingMealId
    );
    return {
      calories: relevant.reduce((acc, m) => acc + m.total_calories, 0),
      protein: relevant.reduce((acc, m) => acc + m.total_protein, 0),
      carbs: relevant.reduce((acc, m) => acc + m.total_carbs, 0),
      fat: relevant.reduce((acc, m) => acc + m.total_fat, 0),
      fibre: relevant.reduce((acc, m) => acc + m.total_fibre, 0),
      cost: relevant.reduce((acc, m) => acc + m.additional_cost_inr, 0),
    };
  }, [loggedMeals, selectedDate, editingMealId]);

  // Deterministic Recommendations
  const recommendations: RecommendationOption[] = useMemo(() => {
    return generateRecommendations({
      base_meal: currentMessMeal,
      available_store_items: storeItems,
      user_profile: userProfile,
      daily_targets: dailyTargets,
      logged_today_totals: todayLoggedTotals,
    });
  }, [currentMessMeal, storeItems, userProfile, dailyTargets, todayLoggedTotals]);

  // Portion control handler
  const setPortion = (dishId: string, value: number) => {
    setDishPortions((prev) => ({
      ...prev,
      [dishId]: Math.max(0, value),
    }));
  };

  // Add-on controls
  const handleAddAddon = (item: FoodItem) => {
    if (selectedAddons.length >= 2) {
      alert('You can select a maximum of 2 store add-ons per meal as per plan rules.');
      return;
    }
    const existing = selectedAddons.find((a) => a.item.id === item.id);
    if (existing) {
      setSelectedAddons(
        selectedAddons.map((a) =>
          a.item.id === item.id ? { ...a, portion: a.portion + 1 } : a
        )
      );
    } else {
      setSelectedAddons([...selectedAddons, { item, portion: 1 }]);
    }
    setIsAddonModalOpen(false);
  };

  const removeAddon = (itemId: string) => {
    setSelectedAddons(selectedAddons.filter((a) => a.item.id !== itemId));
  };

  const updateAddonPortion = (itemId: string, portion: number) => {
    if (portion <= 0) {
      removeAddon(itemId);
    } else {
      setSelectedAddons(
        selectedAddons.map((a) =>
          a.item.id === itemId ? { ...a, portion } : a
        )
      );
    }
  };

  // 1-Click apply recommendation
  const applyRecommendation = (rec: RecommendationOption) => {
    const newPortions: Record<string, number> = {};
    currentMessMeal.dishes.forEach((d) => {
      const match = rec.portion_adjustments.find((p) => p.dish_id === d.id);
      newPortions[d.id] = match ? match.portion : 1;
    });
    setDishPortions(newPortions);
    setSelectedAddons(rec.add_ons);

    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#F97316', '#10B981', '#F59E0B'],
    });
  };

  // Save meal handler
  const handleLogMeal = () => {
    if (currentConsumedItems.length === 0) {
      alert('Please select at least one food item or portion.');
      return;
    }

    setIsSaving(true);

    const mealId =
      editingMealId ||
      `log_${selectedDate.replace(/-/g, '')}_${category.toLowerCase()}_${Date.now()}`;

    const newMeal: LoggedMeal = {
      id: mealId,
      user_id: userProfile.id,
      date: selectedDate,
      meal_category: category,
      mess_base_name: currentMessMeal.name,
      foods: currentConsumedItems,
      total_calories: liveTotals.calories,
      total_protein: liveTotals.protein,
      total_carbs: liveTotals.carbs,
      total_fat: liveTotals.fat,
      total_fibre: liveTotals.fibre,
      total_micronutrients: liveTotals.micronutrients,
      additional_cost_inr: liveTotals.additional_cost_inr,
      notes: notes.trim(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    onSaveMeal(newMeal);

    setIsSaving(false);
    setSaveSuccess(true);

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#10B981', '#F97316', '#3B82F6'],
    });

    setTimeout(() => {
      setSaveSuccess(false);
      onNavigate('history');
    }, 1200);
  };

  // AI Advisor question submit
  const handleAskAdvisor = async (promptText?: string) => {
    const question = promptText || advisorQuery;
    if (!question.trim()) return;

    setAdvisorResponses((prev) => [...prev, { role: 'user', text: question }]);
    setAdvisorQuery('');
    setAdvisorLoading(true);

    try {
      const remainingTargets = {
        calories: Math.max(0, dailyTargets.calories - todayLoggedTotals.calories),
        protein: Math.max(0, dailyTargets.protein_g - todayLoggedTotals.protein),
        fibre: Math.max(0, dailyTargets.fibre_g - todayLoggedTotals.fibre),
      };

      const data = await fetchWithRetry('/api/gemini/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: question,
          userProfile,
          currentMeal: currentMessMeal,
          dailyTargets,
          availableStoreItems: storeItems,
          remainingTargets,
        }),
      });

      if (data.success && data.response) {
        setAdvisorResponses((prev) => [
          ...prev,
          { role: 'assistant', text: data.response },
        ]);
      } else {
        setAdvisorResponses((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              data.response ||
              'Consider adding 1 Boiled Egg (₹10) or Roasted Chana (₹15) to hit your protein target within budget.',
          },
        ]);
      }
    } catch (e) {
      setAdvisorResponses((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            'For a high protein campus choice, 1-2 Boiled Eggs (₹10 each, +6.3g protein) or Fresh Paneer 50g (₹25, +9.2g protein) fit nicely within your meal budget.',
        },
      ]);
    } finally {
      setAdvisorLoading(false);
    }
  };

  const advisorChips = [
    'I want more protein',
    'Make it cheaper',
    'I don’t want eggs',
    'Suggest a vegetarian option',
    'What can I eat to increase fibre?',
    'Which available foods contain iron?',
    'How can I use my remaining budget?',
  ];

  return (
    <div className="space-y-6">
      {/* Header & Category Selection */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                {editingMealId ? 'Edit Logged Meal Portions' : 'Meal Builder & Portion Controls'}
              </h1>
              {editingMealId && (
                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  Editing Mode
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust base mess portions (prepaid) and pick up to 2 canteen add-ons.
            </p>
          </div>

          {/* Date Picker */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3.5 py-1.5 rounded-xl text-xs">
            <Calendar className="w-4 h-4 text-orange-500" />
            <span className="font-semibold text-slate-500">{dayName}:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
            />
          </div>
        </div>

        {/* Meal Category Tabs */}
        <div className="flex items-center gap-2 pt-4 overflow-x-auto">
          {(['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as MealCategory[]).map((cat) => {
            const isActive = category === cat;
            return (
              <button
                key={cat}
                onClick={() => handleCategoryChange(cat)}
                className={`py-2 px-4 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Left Meal Builder + Right AI Recommendations & Advisor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Portion Adjuster & Add-ons (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Base Mess Meal Dishes Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wider">
                  Prepaid Mess Base (₹0)
                </span>
                <h2 className="text-base font-extrabold text-slate-900 mt-1">
                  {currentMessMeal.name}
                </h2>
              </div>
              <span className="text-xs text-slate-500 font-medium bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-xl">
                {uniqueMessDishes.length} items
              </span>
            </div>

            {/* Mess Menu Day Info & Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 mb-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Mess Menu Day:</span>
                <span className="font-black text-emerald-900 bg-white border border-emerald-300 px-2.5 py-0.5 rounded-lg shadow-2xs">
                  {activeMessDay}
                </span>
                {activeMessDay !== dayName && (
                  <span className="text-[11px] text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md font-semibold">
                    (Calendar date: {dayName})
                  </span>
                )}
              </div>

              {publishedDays.length > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold text-slate-500">Switch day:</span>
                  {publishedDays.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedMessDayOverride(d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        activeMessDay === d
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-white hover:bg-emerald-100/60 text-slate-700 border border-emerald-200/60'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {uniqueMessDishes.length > 0 ? (
              <div className="space-y-4 divide-y divide-slate-100">
                {uniqueMessDishes.map((dish) => {
                  const portion = dishPortions[dish.id] !== undefined ? dishPortions[dish.id] : 1;
                  const effectiveDish = getEffectiveItem(dish);
                  const itemNutrients = calculateItemNutrients(effectiveDish, portion);

                  return (
                    <div key={dish.id} className="pt-4 first:pt-0">
                      <div className="flex flex-col gap-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">{dish.name}</h4>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                  dish.diet_type === 'non_vegetarian'
                                    ? 'bg-red-50 text-red-600'
                                    : 'bg-emerald-50 text-emerald-600'
                                }`}
                              >
                                {dish.diet_type === 'non_vegetarian' ? 'Non-Veg' : 'Veg'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600 mt-1">
                              <span className="font-bold text-slate-800 bg-slate-100 border border-slate-200/90 px-2.5 py-1 rounded-md inline-flex items-center gap-1.5 shadow-2xs">
                                <span>Standard Serving Size: {formatItemServing(dish)}</span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenServingEditor(dish)}
                                  className="text-orange-600 hover:text-orange-800 hover:bg-orange-100/70 px-1.5 py-0.5 rounded transition-colors inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer border border-orange-200/60 ml-0.5"
                                  title="Edit standard serving size"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                              </span>
                              <span>•</span>
                              <span className="font-semibold text-slate-700">
                                {itemNutrients.calories.toFixed(1)} kcal, {itemNutrients.protein.toFixed(1)}g protein, {itemNutrients.carbs.toFixed(1)}g carbs, {itemNutrients.fat.toFixed(1)}g fat
                              </span>
                            </div>
                          </div>

                          {/* Quick Portion Chips */}
                          <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl shrink-0 self-start sm:self-center">
                            {[
                              { val: 0, label: 'Skip' },
                              { val: 0.5, label: '0.5x' },
                              { val: 1.0, label: '1x' },
                              { val: 1.5, label: '1.5x' },
                              { val: 2.0, label: '2x' },
                            ].map((btn) => (
                              <button
                                key={btn.label}
                                type="button"
                                onClick={() => setPortion(dish.id, btn.val)}
                                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                  portion === btn.val
                                    ? 'bg-orange-500 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Manually Editable Controls & Interactive Slider */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 p-2.5 rounded-2xl border border-slate-200/60">
                          {/* Manual Input & Stepper */}
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-600">Manual portion:</span>
                            <div className="flex items-center gap-1 bg-white border border-emerald-300 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20 rounded-xl px-2 py-0.5 shadow-2xs">
                              <button
                                type="button"
                                onClick={() =>
                                  setPortion(
                                    dish.id,
                                    Math.max(0, Math.round((portion - 0.25) * 100) / 100)
                                  )
                                }
                                className="w-6 h-6 flex items-center justify-center font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded text-sm cursor-pointer"
                                title="Decrease by 0.25"
                              >
                                −
                              </button>
                              <div className="flex items-center">
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max="10"
                                  value={portion === 0 ? '0' : portion}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                      setPortion(dish.id, 0);
                                    } else {
                                      const val = parseFloat(raw);
                                      if (!isNaN(val)) {
                                        setPortion(
                                          dish.id,
                                          Math.max(0, Math.min(10, Math.round(val * 100) / 100))
                                        );
                                      }
                                    }
                                  }}
                                  className="w-14 text-center text-xs font-black text-slate-900 focus:outline-none bg-slate-50 border border-slate-200 rounded py-0.5"
                                />
                                <span className="text-[10px] text-slate-400 font-bold ml-1">x</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setPortion(dish.id, Math.round((portion + 0.25) * 100) / 100)
                                }
                                className="w-6 h-6 flex items-center justify-center font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded text-sm cursor-pointer"
                                title="Increase by 0.25"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Range Slider for Smooth Portions */}
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min="0"
                              max="3"
                              step="0.25"
                              value={portion}
                              onChange={(e) => setPortion(dish.id, parseFloat(e.target.value))}
                              className="w-24 sm:w-28 accent-orange-500 cursor-pointer"
                            />
                            <span className="text-[11px] font-bold min-w-16">
                              {portion === 0 ? (
                                <span className="text-red-500">Skipped (0g)</span>
                              ) : (
                                <span className="text-emerald-700">{portion}x serving</span>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-4">No dishes configured for this meal.</p>
            )}
          </div>

          {/* Store Add-ons Section (Canteen & Fresh & Green) */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200 uppercase tracking-wider">
                  Campus Store Add-ons (Max 2 items)
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1">
                  Canteen & Fresh & Green Options
                </h3>
              </div>

              {selectedAddons.length < 2 && (
                <button
                  type="button"
                  onClick={() => setIsAddonModalOpen(true)}
                  className="bg-orange-50 hover:bg-orange-100 text-orange-600 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors border border-orange-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Store Item</span>
                </button>
              )}
            </div>

            {selectedAddons.length > 0 ? (
              <div className="space-y-3">
                {selectedAddons.map((addon) => {
                  const effectiveAddon = getEffectiveItem(addon.item);
                  const nutrients = calculateItemNutrients(effectiveAddon, addon.portion);
                  return (
                    <div
                      key={addon.item.id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-900">{addon.item.name}</h4>
                          <span className="text-[10px] font-semibold text-slate-400">
                            [{addon.item.store}]
                          </span>
                          <span className="text-[10px] font-bold text-orange-600">
                            ₹{nutrients.price_inr}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 mt-1">
                          <span className="font-bold text-slate-800 bg-slate-100 border border-slate-200/90 px-2.5 py-1 rounded-md inline-flex items-center gap-1.5 shadow-2xs">
                            <span>Standard Serving Size: {formatItemServing(addon.item)}</span>
                            <button
                              type="button"
                              onClick={() => handleOpenServingEditor(addon.item)}
                              className="text-orange-600 hover:text-orange-800 hover:bg-orange-100/70 px-1.5 py-0.5 rounded transition-colors inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer border border-orange-200/60 ml-0.5"
                              title="Edit standard serving size"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-slate-700">
                            {nutrients.calories.toFixed(1)} kcal • {nutrients.protein.toFixed(1)}g protein • {nutrients.carbs.toFixed(1)}g carbs
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/60">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-600">Portion:</span>
                          <div className="flex items-center gap-1 bg-white border border-emerald-300 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20 rounded-xl px-2 py-0.5 shadow-2xs">
                            <button
                              type="button"
                              onClick={() =>
                                updateAddonPortion(
                                  addon.item.id,
                                  Math.max(0.25, Math.round((addon.portion - 0.25) * 100) / 100)
                                )
                              }
                              className="w-5 h-5 flex items-center justify-center text-xs font-bold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                              title="Decrease"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              step="0.25"
                              min="0.25"
                              max="10"
                              value={addon.portion}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                updateAddonPortion(addon.item.id, isNaN(val) ? 1 : Math.max(0.1, val));
                              }}
                              className="w-12 text-center text-xs font-black text-slate-900 focus:outline-none bg-slate-50 border border-slate-200 rounded py-0.5"
                            />
                            <span className="text-[10px] text-slate-400 font-bold ml-0.5">x</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateAddonPortion(
                                  addon.item.id,
                                  Math.round((addon.portion + 0.25) * 100) / 100
                                )
                              }
                              className="w-5 h-5 flex items-center justify-center text-xs font-bold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                              title="Increase"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Quick Chips for add-on */}
                        <div className="flex items-center gap-1">
                          {[0.5, 1, 1.5, 2].map((pVal) => (
                            <button
                              key={pVal}
                              type="button"
                              onClick={() => updateAddonPortion(addon.item.id, pVal)}
                              className={`px-2 py-0.5 text-[10px] font-bold rounded-lg cursor-pointer transition-colors ${
                                addon.portion === pVal
                                  ? 'bg-orange-500 text-white shadow-2xs'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                              }`}
                            >
                              {pVal}x
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => removeAddon(addon.item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200">
                <p className="text-xs text-slate-500 font-medium">
                  No store add-ons selected. (Prepaid mess meal only = ₹0)
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddonModalOpen(true)}
                  className="mt-2 text-xs font-bold text-orange-600 hover:underline"
                >
                  Browse Canteen & Fresh & Green Items
                </button>
              </div>
            )}
          </div>

          {/* Notes & Log Button Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Meal Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Post-workout dinner, skipped dessert"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            {/* Prominent Log Button */}
            <button
              type="button"
              onClick={handleLogMeal}
              disabled={isSaving || saveSuccess}
              className={`w-full py-4 px-6 rounded-2xl font-black text-sm text-white shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
                saveSuccess
                  ? 'bg-emerald-600 shadow-emerald-500/30'
                  : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-orange-500/30 active:scale-[0.99]'
              }`}
            >
              {saveSuccess ? (
                <>
                  <Check className="w-5 h-5 animate-scale" />
                  <span>Meal Logged Successfully!</span>
                </>
              ) : isSaving ? (
                <span>Saving to Daily Intake...</span>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  <span>
                    {editingMealId ? 'Update Logged Meal' : 'Log Meal to Daily Intake'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Live Meal Totals + AI Recommendations & Advisor (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Calculated Totals Card */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-bold text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                Live Nutritional Totals
              </span>
              <span className="text-xs font-bold text-emerald-400">
                {liveTotals.additional_cost_inr === 0
                  ? 'Prepaid (₹0)'
                  : `+₹${liveTotals.additional_cost_inr} add-on`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-white/10 rounded-2xl p-3.5 backdrop-blur-xs">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Calories</div>
                <div className="text-2xl font-black text-white mt-0.5">
                  {liveTotals.calories} <span className="text-xs font-semibold text-slate-300">kcal</span>
                </div>
              </div>

              <div className="bg-white/10 rounded-2xl p-3.5 backdrop-blur-xs">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Protein</div>
                <div className="text-2xl font-black text-emerald-400 mt-0.5">
                  {liveTotals.protein} <span className="text-xs font-semibold text-slate-300">g</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs pt-3 border-t border-white/10">
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">Carbs</span>
                <span className="font-bold text-white">{liveTotals.carbs}g</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">Fat</span>
                <span className="font-bold text-white">{liveTotals.fat}g</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">Fibre</span>
                <span className="font-bold text-purple-300">{liveTotals.fibre}g</span>
              </div>
            </div>

            {/* Micronutrients row */}
            <div className="mt-3 pt-3 border-t border-white/10 text-[11px] text-slate-300 flex justify-between">
              <span>Calcium: {liveTotals.micronutrients.calcium_mg ?? 'Data unavailable'} mg</span>
              <span>Iron: {liveTotals.micronutrients.iron_mg ?? 'Data unavailable'} mg</span>
            </div>
          </div>

          {/* Deterministic Recommendations Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-orange-500" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Top Deterministic Options
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 mb-4">
              Ranked algorithms filtering out allergens & strictly respecting your ₹{userProfile.budget_per_addon_inr} budget.
            </p>

            <div className="space-y-3">
              {recommendations.map((rec, index) => (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 hover:border-orange-300 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap gap-1 mb-1">
                        {rec.badges.map((b) => (
                          <span
                            key={b}
                            className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                      <h4 className="text-xs font-black text-slate-900">{rec.title}</h4>
                    </div>

                    <span className="text-xs font-bold text-slate-900 shrink-0">
                      ₹{rec.totals.additional_cost_inr}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                    {rec.explanation}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-700">
                      {rec.totals.calories} kcal • {rec.totals.protein}g protein
                    </span>

                    <button
                      type="button"
                      onClick={() => applyRecommendation(rec)}
                      className="text-xs font-bold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <span>Apply</span>
                      <ChevronDown className="w-3.5 h-3.5 rotate-270" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Gemini Nutrition Advisor Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="w-4 h-4 text-orange-500" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                AI Nutrition Advisor
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Ask questions to understand portions or tailor recommendations to your cravings.
            </p>

            {/* Quick Chips */}
            <div className="flex flex-wrap gap-1.5 mb-3.5">
              {advisorChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleAskAdvisor(chip)}
                  className="text-[10px] font-semibold bg-orange-50 hover:bg-orange-100 text-orange-800 px-2.5 py-1 rounded-lg border border-orange-200/70 transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Chat Box */}
            <div className="max-h-48 overflow-y-auto space-y-2 mb-3 pr-1 text-xs">
              {advisorResponses.map((msg, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-xl ${
                    msg.role === 'user'
                      ? 'bg-orange-500 text-white ml-6 text-right'
                      : 'bg-slate-100 text-slate-800 mr-4'
                  }`}
                >
                  <p className="leading-relaxed">{msg.text}</p>
                </div>
              ))}
              {advisorLoading && (
                <div className="p-2.5 rounded-xl bg-slate-100 text-slate-500 text-xs italic">
                  Analyzing nutrition rules...
                </div>
              )}
            </div>

            {/* Input */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Ask e.g. 'Can I add curd instead of eggs?'"
                value={advisorQuery}
                onChange={(e) => setAdvisorQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAskAdvisor())}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
              <button
                type="button"
                onClick={() => handleAskAdvisor()}
                disabled={advisorLoading}
                className="p-2 bg-orange-500 text-white rounded-xl hover:bg-orange-600 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Store Addon Modal */}
      {isAddonModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl animate-in fade-in">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Select Store Add-on Item
                </h3>
                <p className="text-xs text-slate-500">
                  Canteen & Fresh & Green verified catalogue
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddonModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Filters */}
            <div className="p-4 border-b border-slate-100 flex gap-2">
              <input
                type="text"
                placeholder="Search food item..."
                value={addonSearch}
                onChange={(e) => setAddonSearch(e.target.value)}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
              <select
                value={addonStoreFilter}
                onChange={(e) => setAddonStoreFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="all">All Stores</option>
                <option value="Canteen">Canteen</option>
                <option value="Fresh & Green">Fresh & Green</option>
              </select>
            </div>

            {/* Item List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 divide-y divide-slate-100">
              {storeItems
                .filter((item) => {
                  if (item.store === 'Mess') return false;
                  if (addonStoreFilter !== 'all' && item.store !== addonStoreFilter) return false;
                  if (
                    addonSearch &&
                    !item.name.toLowerCase().includes(addonSearch.toLowerCase())
                  )
                    return false;
                  return true;
                })
                .map((item) => (
                  <div
                    key={item.id}
                    className="pt-2 first:pt-0 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900">{item.name}</span>
                        <span className="text-[10px] text-slate-400">({item.store})</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 mt-1">
                        <span className="font-bold text-slate-800 bg-slate-100 border border-slate-200/90 px-2 py-0.5 rounded-md inline-flex items-center gap-1.5 shadow-2xs">
                          <span>Standard Serving Size: {formatItemServing(item)}</span>
                          <button
                            type="button"
                            onClick={() => handleOpenServingEditor(item)}
                            className="text-orange-600 hover:text-orange-800 hover:bg-orange-100/70 px-1 py-0.5 rounded transition-colors inline-flex items-center gap-0.5 text-[10px] font-bold cursor-pointer"
                            title="Edit standard serving size"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                            <span>Edit</span>
                          </button>
                        </span>
                        <span>•</span>
                        <span>
                          {item.calories} kcal • {item.protein}g protein •{' '}
                          <span className="font-bold text-orange-600">₹{item.price_inr}</span>
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddAddon(item)}
                      className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-3 py-1.5 rounded-xl text-xs transition-colors cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Standard Serving Size Editor Modal */}
      {editingServingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Edit Standard Serving Size
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingServingItem.name} ({editingServingItem.store || 'Mess'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingServingItem(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Formatted Output Preview */}
            <div className="bg-orange-50/70 border border-orange-200/80 rounded-2xl p-3.5 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-800 block">
                Standard Serving Size Display Preview
              </span>
              <div className="text-sm font-black text-slate-900">
                Standard Serving Size:{' '}
                <span className="text-orange-600">
                  {servingEditAmount} {servingEditUnit}
                  {servingEditDescriptor.trim() ? ` (${servingEditDescriptor.trim()})` : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                This sets your baseline 1.0x serving. Nutritional macros automatically recalibrate.
              </p>
            </div>

            {/* Inputs */}
            <div className="space-y-4">
              {/* Portion Amount & Unit Toggle */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Standard Portion Quantity & Unit
                </label>
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7 relative">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={servingEditAmount}
                      onChange={(e) => setServingEditAmount(Math.max(1, parseFloat(e.target.value) || 0))}
                      className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 rounded-xl px-3 py-2 text-sm font-bold text-slate-900"
                      placeholder="e.g. 120"
                    />
                  </div>
                  <div className="col-span-5 grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setServingEditUnit('gm')}
                      className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        servingEditUnit === 'gm'
                          ? 'bg-orange-500 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      gm
                    </button>
                    <button
                      type="button"
                      onClick={() => setServingEditUnit('ml')}
                      className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        servingEditUnit === 'ml'
                          ? 'bg-orange-500 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ml
                    </button>
                  </div>
                </div>
              </div>

              {/* Optional Descriptor */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Portion Descriptor / Container (Optional)
                  </label>
                  <span className="text-[10px] text-slate-400">e.g. 1 bowl, 1 glass</span>
                </div>
                <input
                  type="text"
                  value={servingEditDescriptor}
                  onChange={(e) => setServingEditDescriptor(e.target.value)}
                  placeholder="e.g. 1 bowl, 1 plate, 1 glass, 1 pack"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 rounded-xl px-3 py-2 text-xs text-slate-900"
                />

                {/* Quick suggestions */}
                <div className="flex items-center gap-1.5 flex-wrap mt-2">
                  <span className="text-[10px] text-slate-400 font-semibold">Quick pick:</span>
                  {['1 bowl', '1 katori', '1 plate', '1 glass', '1 cup', '1 pack', '1 piece'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setServingEditDescriptor(chip)}
                      className={`text-[10px] px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                        servingEditDescriptor === chip
                          ? 'bg-orange-100 border-orange-300 text-orange-700 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleResetServingSize}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                title="Reset to default factory standard portion"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Default</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingServingItem(null)}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveServingSize}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl text-xs transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Serving Size</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
