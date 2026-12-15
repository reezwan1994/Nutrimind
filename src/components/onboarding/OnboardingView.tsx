import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  X,
  Activity,
  Target,
  Sparkles,
  Info,
} from 'lucide-react';
import {
  ActivityLevel,
  DietPreference,
  Gender,
  PrimaryGoal,
  UserProfile,
} from '../../types/nutrition';
import { calculateDailyTargets } from '../../utils/nutritionCalculator';

interface OnboardingViewProps {
  initialProfile: UserProfile;
  onComplete: (updated: UserProfile) => void;
  onCancel?: () => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  initialProfile,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2>(1);

  // Form states
  const [name, setName] = useState(initialProfile.name || '');
  const [age, setAge] = useState<number>(initialProfile.age || 24);
  const [sex, setSex] = useState<Gender>(initialProfile.sex || 'male');
  const [heightCm, setHeightCm] = useState<number>(initialProfile.height_cm || 175);
  const [weightKg, setWeightKg] = useState<number>(initialProfile.weight_kg || 70);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    initialProfile.activity_level || 'moderately_active'
  );
  const [goal, setGoal] = useState<string>(initialProfile.goal || 'Build muscle / improve protein intake');
  const [isProjectingGoal, setIsProjectingGoal] = useState(false);
  const [geminiTargetExplanation, setGeminiTargetExplanation] = useState<string>('');

  // Step 2 states
  const [dietPreference, setDietPreference] = useState<DietPreference>(
    initialProfile.diet_preference || 'non_vegetarian'
  );
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(
    initialProfile.allergies || []
  );
  const [customAllergyInput, setCustomAllergyInput] = useState('');
  const [customAllergies, setCustomAllergies] = useState<string[]>(
    initialProfile.custom_allergies || []
  );

  const [foodLikesInput, setFoodLikesInput] = useState(
    (initialProfile.food_likes || ['eggs', 'paneer', 'chicken', 'fruits']).join(', ')
  );
  const [foodDislikesInput, setFoodDislikesInput] = useState(
    (initialProfile.food_dislikes || ['mushrooms', 'brinjal']).join(', ')
  );
  const [budgetOption, setBudgetOption] = useState<number>(
    initialProfile.budget_per_addon_inr || 30
  );
  const [customBudget, setCustomBudget] = useState<string>('');

  const commonAllergens = [
    'Milk/dairy',
    'Eggs',
    'Peanuts',
    'Tree nuts',
    'Soy',
    'Gluten/wheat',
    'Seafood',
  ];

  const toggleAllergy = (allergen: string) => {
    if (selectedAllergies.includes(allergen)) {
      setSelectedAllergies(selectedAllergies.filter((a) => a !== allergen));
    } else {
      setSelectedAllergies([...selectedAllergies, allergen]);
    }
  };

  const addCustomAllergy = () => {
    if (customAllergyInput.trim() && !customAllergies.includes(customAllergyInput.trim())) {
      setCustomAllergies([...customAllergies, customAllergyInput.trim()]);
      setCustomAllergyInput('');
    }
  };

  const removeCustomAllergy = (item: string) => {
    setCustomAllergies(customAllergies.filter((a) => a !== item));
  };

  const [nameError, setNameError] = useState('');

  const handleNextStep = () => {
    if (!name.trim()) {
      setNameError('Please enter your full name.');
      return;
    }
    setNameError('');
    setStep(2);
  };

  const handleFinish = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setNameError('Please enter your full name.');
      setStep(1);
      return;
    }

    const finalBudget =
      budgetOption === -1 && customBudget ? parseInt(customBudget, 10) || 30 : budgetOption;

    const likes = foodLikesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const dislikes = foodDislikesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const updated: UserProfile = {
      ...initialProfile,
      name: cleanName,
      age: Number(age),
      sex,
      height_cm: Number(heightCm),
      weight_kg: Number(weightKg),
      activity_level: activityLevel,
      goal,
      diet_preference: dietPreference,
      allergies: selectedAllergies,
      custom_allergies: customAllergies,
      food_likes: likes,
      food_dislikes: dislikes,
      budget_per_addon_inr: finalBudget,
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    };

    onComplete(updated);
  };

  // Live estimate preview
  const previewTargets = calculateDailyTargets({
    age,
    sex,
    height_cm: heightCm,
    weight_kg: weightKg,
    activity_level: activityLevel,
    goal,
  });

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          {step === 2 ? (
            <button
              onClick={() => setStep(1)}
              className="p-2 hover:bg-slate-100 rounded-xl text-slate-600 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            onCancel && (
              <button
                onClick={onCancel}
                className="p-2 hover:bg-slate-100 rounded-xl text-slate-600 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )
          )}
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {initialProfile.onboarding_completed ? 'Edit Your Profile' : 'Create Your Profile'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Tell us a little about yourself so we can give you personalized meal recommendations.
            </p>
          </div>
        </div>

        {/* Step Progress */}
        <div className="text-right">
          <span className="text-xs font-bold text-slate-700">{step} / 2</span>
          <div className="w-24 h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
            <div
              className="h-full bg-orange-500 transition-all duration-300"
              style={{ width: step === 1 ? '50%' : '100%' }}
            ></div>
          </div>
        </div>
      </div>

      {step === 1 ? (
        <div className="space-y-8 animate-in fade-in">
          {/* Section: Basic Information */}
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-lg">👤</span>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Basic Information
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Enter your full name"
                value={name}
                maxLength={120}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError && e.target.value.trim()) setNameError('');
                }}
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
              {nameError && (
                <p className="text-xs font-semibold text-red-600 mt-1.5">{nameError}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Age (years)
                </label>
                <input
                  type="number"
                  min="16"
                  max="80"
                  value={age}
                  onChange={(e) => setAge(parseInt(e.target.value, 10) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Sex (for BMR estimate)
                </label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as Gender)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Height (cm)
                </label>
                <input
                  type="number"
                  min="100"
                  max="230"
                  value={heightCm}
                  onChange={(e) => setHeightCm(parseInt(e.target.value, 10) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  min="30"
                  max="200"
                  value={weightKg}
                  onChange={(e) => setWeightKg(parseInt(e.target.value, 10) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>
            </div>
          </div>

          {/* Section: Activity Level */}
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-5 h-5 text-orange-500" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Activity Level
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  id: 'sedentary',
                  title: 'Sedentary',
                  desc: 'Little or no exercise',
                },
                {
                  id: 'lightly_active',
                  title: 'Lightly active',
                  desc: '1-3 days/week',
                },
                {
                  id: 'moderately_active',
                  title: 'Moderately active',
                  desc: '3-5 days/week',
                },
                {
                  id: 'very_active',
                  title: 'Very active',
                  desc: '6-7 days/week',
                },
              ].map((lvl) => {
                const isSelected = activityLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setActivityLevel(lvl.id as ActivityLevel)}
                    className={`p-4 rounded-xl text-left border-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/40 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">{lvl.title}</div>
                    <div className="text-xs text-slate-500 mt-1">{lvl.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section: Primary Goal (Manual entry with Gemini Mifflin-St Jeor intelligence) */}
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-orange-500" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Primary Goal
                </h2>
              </div>
              <span className="text-[10px] font-bold text-orange-700 bg-orange-100 px-2.5 py-0.5 rounded-full uppercase">
                Gemini Intelligence
              </span>
            </div>

            <p className="text-xs text-slate-500">
              Type your goal manually. Gemini intelligence calculates your projected daily targets using the Mifflin–St Jeor formula.
            </p>

            <div className="relative">
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Build muscle & improve protein intake, or Lose 4kg for football tournament"
                className="w-full bg-slate-50 border border-slate-200 focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/20 rounded-xl px-4 py-3 text-sm font-semibold text-slate-900 shadow-2xs outline-none transition-all pr-32"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!goal.trim()) return;
                  setIsProjectingGoal(true);
                  try {
                    const res = await fetch('/api/gemini/calculate-targets', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        goalText: goal,
                        age,
                        sex,
                        height_cm: heightCm,
                        weight_kg: weightKg,
                        activity_level: activityLevel,
                      }),
                    });
                    const d = await res.json();
                    if (d.success && d.data) {
                      setGeminiTargetExplanation(d.data.explanation || '');
                    }
                  } catch (e) {
                    console.error('Goal projection error:', e);
                  } finally {
                    setIsProjectingGoal(false);
                  }
                }}
                disabled={isProjectingGoal || !goal.trim()}
                className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 text-white font-bold text-xs rounded-lg flex items-center gap-1 shadow-xs transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isProjectingGoal ? 'Thinking...' : 'AI Analyze'}</span>
              </button>
            </div>

            {/* Quick starter chips */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {[
                'Build muscle & improve protein intake',
                'Lose weight & burn fat',
                'Maintain weight & stay fit',
                'Gain weight & muscle mass',
                'Balanced healthy eating',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGoal(preset)}
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                    goal.toLowerCase() === preset.toLowerCase()
                      ? 'bg-orange-50 border-orange-300 text-orange-700 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Calculated preview using Mifflin-St Jeor Formula */}
            <div className="mt-4 p-4 rounded-xl bg-orange-50/70 border border-orange-200 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                <span className="font-bold text-slate-800">
                  Projected Daily Targets (Mifflin–St Jeor Formula):
                </span>
                <span className="font-black text-orange-700 text-sm">
                  {previewTargets.calories.toFixed(1)} kcal | {previewTargets.protein_g.toFixed(1)}g Protein
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-600 font-semibold flex-wrap">
                <span>Carbs: <strong className="text-slate-900">{previewTargets.carbs_g.toFixed(1)}g</strong></span>
                <span>•</span>
                <span>Fat: <strong className="text-slate-900">{previewTargets.fat_g.toFixed(1)}g</strong></span>
                <span>•</span>
                <span>Fibre: <strong className="text-slate-900">{previewTargets.fibre_g.toFixed(1)}g</strong></span>
              </div>
              {geminiTargetExplanation && (
                <p className="text-[11px] text-slate-700 bg-white/80 p-2.5 rounded-lg border border-orange-100 mt-2 leading-relaxed">
                  <span className="font-bold text-slate-900">Gemini Intelligence: </span>
                  {geminiTargetExplanation}
                </p>
              )}
            </div>
          </div>

          {/* Next Button */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleNextStep}
              className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-8 py-3.5 rounded-xl shadow-md shadow-orange-500/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8 animate-in fade-in">
          {/* Section: Dietary Preference */}
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Dietary Preference
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'vegetarian', label: 'Vegetarian', icon: '🌱' },
                { id: 'non_vegetarian', label: 'Non-vegetarian', icon: '🍗' },
                { id: 'eggetarian', label: 'Eggetarian', icon: '🍳' },
              ].map((diet) => {
                const isSelected = dietPreference === diet.id;
                return (
                  <button
                    key={diet.id}
                    type="button"
                    onClick={() => setDietPreference(diet.id as DietPreference)}
                    className={`p-3.5 rounded-xl border-2 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/50 text-orange-900 shadow-2xs'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span>{diet.icon}</span>
                    <span>{diet.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section: Allergies & Foods to Avoid */}
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2">
              Allergies / Foods to Avoid
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Recommendations will strictly filter out dishes containing these ingredients.
            </p>

            <div className="flex flex-wrap gap-2 mb-4">
              {commonAllergens.map((allergen) => {
                const isSelected = selectedAllergies.includes(allergen);
                return (
                  <button
                    key={allergen}
                    type="button"
                    onClick={() => toggleAllergy(allergen)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-orange-500 text-white border-orange-500 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {allergen}
                  </button>
                );
              })}
            </div>

            {/* Custom Allergen input */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Other allergy (e.g. mushrooms, brinjal, mustard)"
                value={customAllergyInput}
                onChange={(e) => setCustomAllergyInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomAllergy())}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
              <button
                type="button"
                onClick={addCustomAllergy}
                className="bg-slate-900 text-white hover:bg-slate-800 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {customAllergies.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {customAllergies.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-100 text-orange-800 text-xs font-semibold"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() => removeCustomAllergy(item)}
                      className="hover:text-red-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Section: Food Likes / Dislikes */}
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Food Likes / Dislikes
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Foods you like (e.g., eggs, paneer, fruits)
                </label>
                <input
                  type="text"
                  value={foodLikesInput}
                  onChange={(e) => setFoodLikesInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Foods you dislike (e.g., mushrooms, brinjal)
                </label>
                <input
                  type="text"
                  value={foodDislikesInput}
                  onChange={(e) => setFoodDislikesInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>
            </div>
          </div>

          {/* Section: Budget (per add-on item) */}
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2">
              Budget (per add-on item)
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Campus mess food is prepaid (₹0). Specify your spending limit for canteen add-ons.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { val: 0, label: '₹0 (Mess only)' },
                { val: 20, label: '₹10-20' },
                { val: 50, label: '₹20-50' },
                { val: 100, label: '₹50-100' },
                { val: -1, label: 'Custom' },
              ].map((opt) => {
                const isSelected = budgetOption === opt.val;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setBudgetOption(opt.val)}
                    className={`py-3 px-2 rounded-xl text-xs font-bold border-2 transition-all cursor-pointer text-center ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/50 text-orange-900 shadow-2xs'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {budgetOption === -1 && (
              <div className="mt-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Custom Budget per meal (INR):
                </label>
                <input
                  type="number"
                  placeholder="e.g. 40"
                  value={customBudget}
                  onChange={(e) => setCustomBudget(e.target.value)}
                  className="w-36 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900"
                />
              </div>
            )}
          </div>

          {/* Complete Button */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setStep(1)}
              className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            <button
              onClick={handleFinish}
              className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-8 py-3.5 rounded-xl shadow-md shadow-orange-500/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <span>Save & Go to Dashboard</span>
              <Check className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
