import React, { useState } from 'react';
import {
  User,
  Activity,
  Target,
  Sparkles,
  ShieldCheck,
  Check,
  ArrowRight,
  Flame,
  Leaf,
  Loader2,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { UserProfile, DailyTargets } from '../../types/nutrition';
import { OnboardingView } from '../onboarding/OnboardingView';

interface ProfileViewProps {
  userProfile: UserProfile;
  dailyTargets: DailyTargets;
  onUpdateProfile: (updated: UserProfile) => void;
  onNavigate: (view: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  userProfile,
  dailyTargets,
  onUpdateProfile,
  onNavigate,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [manualGoalInput, setManualGoalInput] = useState(userProfile.goal || '');
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculationResult, setCalculationResult] = useState<{
    bmr: number;
    tdee: number;
    category: string;
    targets: {
      calories: number;
      calories_min: number;
      calories_max: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
      fibre_g: number;
    };
    explanation: string;
  } | null>(null);
  const [savedSuccessMsg, setSavedSuccessMsg] = useState(false);

  // Gemini Intelligence Mifflin-St Jeor Target Calculation
  const handleCalculateTargets = async () => {
    if (!manualGoalInput.trim()) return;
    setIsCalculating(true);
    setCalculationResult(null);

    try {
      const res = await fetch('/api/gemini/calculate-targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goalText: manualGoalInput,
          age: userProfile.age,
          sex: userProfile.sex,
          height_cm: userProfile.height_cm,
          weight_kg: userProfile.weight_kg,
          activity_level: userProfile.activity_level,
        }),
      });

      const data = await res.json();
      if (data.success && data.data) {
        setCalculationResult(data.data);
      }
    } catch (e) {
      console.error('Error calculating Mifflin-St Jeor targets:', e);
    } finally {
      setIsCalculating(false);
    }
  };

  const handleApplyCalculatedTargets = () => {
    if (!calculationResult) return;

    const updated: UserProfile = {
      ...userProfile,
      goal: manualGoalInput.trim(),
      custom_calorie_target: calculationResult.targets.calories,
      custom_protein_target: calculationResult.targets.protein_g,
      custom_carbs_target: calculationResult.targets.carbs_g,
      custom_fat_target: calculationResult.targets.fat_g,
      updated_at: new Date().toISOString(),
    };

    onUpdateProfile(updated);
    setSavedSuccessMsg(true);
    setTimeout(() => setSavedSuccessMsg(false), 3000);
  };

  if (isEditing) {
    return (
      <OnboardingView
        initialProfile={userProfile}
        onComplete={(updated) => {
          onUpdateProfile(updated);
          setIsEditing(false);
        }}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white font-black text-2xl flex items-center justify-center shadow-md shadow-orange-500/20">
            {userProfile.name ? userProfile.name.charAt(0).toUpperCase() : 'R'}
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {userProfile.name}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">{userProfile.email}</p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className="text-[11px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-3 py-0.5 rounded-full">
                🎯 {userProfile.goal}
              </span>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full capitalize">
                🥗 {userProfile.diet_preference.replace('_', '-')}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition-colors shadow-xs self-start sm:self-auto cursor-pointer"
        >
          Edit Profile Information
        </button>
      </div>

      {/* Manual Primary Goal & Gemini Intelligence Section (User Request #1) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-emerald-200/80 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Primary Goal & Mifflin–St Jeor Gemini Intelligence
              </h2>
              <p className="text-xs text-slate-500">
                Manually describe your personal fitness goal. Gemini will project your daily nutrition targets using the scientific Mifflin–St Jeor formula.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold bg-orange-100 text-orange-700 px-2.5 py-1 rounded-full uppercase tracking-wider">
            Gemini AI Engine
          </span>
        </div>

        <div className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Your Primary Goal (Type freely in natural language):
            </label>
            <div className="relative">
              <input
                type="text"
                value={manualGoalInput}
                onChange={(e) => setManualGoalInput(e.target.value)}
                placeholder="e.g., Burn belly fat while building lean muscle for badminton with student budget"
                className="w-full bg-slate-50 border border-slate-200 focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/20 rounded-xl px-4 py-3 text-xs font-semibold text-slate-900 shadow-2xs outline-none transition-all pr-36"
              />
              <button
                type="button"
                onClick={handleCalculateTargets}
                disabled={isCalculating || !manualGoalInput.trim()}
                className="absolute right-1.5 top-1.5 bottom-1.5 px-3.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              >
                {isCalculating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Project Targets</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick preset chips for student convenience */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[11px] font-semibold text-slate-500">Quick ideas:</span>
            {[
              'Build lean muscle & improve daily protein',
              'Fat loss deficit while maintaining gym strength',
              'Athletic stamina for university tournaments',
              'Weight gain & high calorie student surplus',
              'Balanced eating on mess diet',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setManualGoalInput(preset)}
                className="text-[10px] font-semibold bg-slate-100 hover:bg-orange-50 hover:text-orange-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          {/* Projected Result Card */}
          {calculationResult && (
            <div className="mt-4 p-5 rounded-2xl bg-gradient-to-br from-orange-50/80 via-amber-50/50 to-emerald-50/60 border border-orange-200/90 shadow-2xs space-y-4 animate-in fade-in slide-in-from-top-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-orange-200/60 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
                      Mifflin–St Jeor Projected Targets
                    </span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                      {calculationResult.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Basal Metabolic Rate: <span className="font-bold">{calculationResult.bmr} kcal</span> • Total Daily Energy Expenditure (TDEE): <span className="font-bold">{calculationResult.tdee} kcal</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleApplyCalculatedTargets}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-xs transition-all cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply to My Profile</span>
                </button>
              </div>

              {/* 5 Macro Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                <div className="bg-white/90 p-3 rounded-xl border border-orange-200">
                  <span className="text-[10px] font-bold text-orange-900 uppercase block">Daily Calories</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">
                    {calculationResult.targets.calories.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">kcal</span>
                  </span>
                </div>

                <div className="bg-white/90 p-3 rounded-xl border border-emerald-200">
                  <span className="text-[10px] font-bold text-emerald-900 uppercase block">Protein</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">
                    {calculationResult.targets.protein_g.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">g</span>
                  </span>
                </div>

                <div className="bg-white/90 p-3 rounded-xl border border-sky-200">
                  <span className="text-[10px] font-bold text-sky-900 uppercase block">Carbohydrates</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">
                    {calculationResult.targets.carbs_g.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">g</span>
                  </span>
                </div>

                <div className="bg-white/90 p-3 rounded-xl border border-amber-200">
                  <span className="text-[10px] font-bold text-amber-900 uppercase block">Total Fat</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">
                    {calculationResult.targets.fat_g.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">g</span>
                  </span>
                </div>

                <div className="bg-white/90 p-3 rounded-xl border border-purple-200 col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-bold text-purple-900 uppercase block">Dietary Fibre</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">
                    {calculationResult.targets.fibre_g.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">g</span>
                  </span>
                </div>
              </div>

              {/* Scientific explanation */}
              <div className="text-[11px] text-slate-700 bg-white/70 p-3 rounded-xl border border-slate-200/70 leading-relaxed">
                <span className="font-bold text-slate-900">Mifflin–St Jeor Calculation Breakdown: </span>
                {calculationResult.explanation}
              </div>
            </div>
          )}

          {savedSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-2 text-xs font-bold text-emerald-800 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Projected Mifflin–St Jeor targets successfully applied to your profile!</span>
            </div>
          )}
        </div>
      </div>

      {/* Target Calculations Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-500" />
            <h2 className="text-base font-extrabold text-slate-900">
              Active Daily Nutrition Targets
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-400">All units to 1 decimal</span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Active targets applied to your meal planning, dashboard progress meters, and AI recommendations.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
          <div className="bg-orange-50/60 p-4 rounded-2xl border border-orange-100 text-center">
            <span className="text-[10px] font-bold text-orange-900 uppercase block">Daily Calories</span>
            <span className="text-xl font-black text-slate-900 mt-1 block">
              {dailyTargets.calories.toFixed(1)} <span className="text-xs font-normal text-slate-500">kcal</span>
            </span>
          </div>

          <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-100 text-center">
            <span className="text-[10px] font-bold text-emerald-900 uppercase block">Protein</span>
            <span className="text-xl font-black text-slate-900 mt-1 block">
              {dailyTargets.protein_g.toFixed(1)} <span className="text-xs font-normal text-slate-500">g</span>
            </span>
          </div>

          <div className="bg-sky-50/60 p-4 rounded-2xl border border-sky-100 text-center">
            <span className="text-[10px] font-bold text-sky-900 uppercase block">Carbohydrates</span>
            <span className="text-xl font-black text-slate-900 mt-1 block">
              {dailyTargets.carbs_g.toFixed(1)} <span className="text-xs font-normal text-slate-500">g</span>
            </span>
          </div>

          <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-100 text-center">
            <span className="text-[10px] font-bold text-amber-900 uppercase block">Total Fat</span>
            <span className="text-xl font-black text-slate-900 mt-1 block">
              {dailyTargets.fat_g.toFixed(1)} <span className="text-xs font-normal text-slate-500">g</span>
            </span>
          </div>

          <div className="bg-purple-50/60 p-4 rounded-2xl border border-purple-100 text-center col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold text-purple-900 uppercase block">Dietary Fibre</span>
            <span className="text-xl font-black text-slate-900 mt-1 block">
              {dailyTargets.fibre_g.toFixed(1)} <span className="text-xs font-normal text-slate-500">g</span>
            </span>
          </div>
        </div>
      </div>

      {/* Profile Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-3">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
            Physical Attributes & Activity
          </h3>

          <div className="flex justify-between py-2 border-b border-slate-100 text-xs">
            <span className="text-slate-500">Age:</span>
            <span className="font-bold text-slate-900">{userProfile.age} years</span>
          </div>

          <div className="flex justify-between py-2 border-b border-slate-100 text-xs">
            <span className="text-slate-500">Sex (for BMR):</span>
            <span className="font-bold text-slate-900 capitalize">{userProfile.sex}</span>
          </div>

          <div className="flex justify-between py-2 border-b border-slate-100 text-xs">
            <span className="text-slate-500">Height:</span>
            <span className="font-bold text-slate-900">{userProfile.height_cm} cm</span>
          </div>

          <div className="flex justify-between py-2 border-b border-slate-100 text-xs">
            <span className="text-slate-500">Weight:</span>
            <span className="font-bold text-slate-900">{userProfile.weight_kg} kg</span>
          </div>

          <div className="flex justify-between py-2 text-xs">
            <span className="text-slate-500">Activity Level:</span>
            <span className="font-bold text-slate-900 capitalize">
              {userProfile.activity_level.replace('_', ' ')}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs space-y-3">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
            Preferences & Budget
          </h3>

          <div className="flex justify-between py-2 border-b border-slate-100 text-xs">
            <span className="text-slate-500">Add-on Budget per meal:</span>
            <span className="font-bold text-slate-900">₹{userProfile.budget_per_addon_inr}</span>
          </div>

          <div className="py-2 border-b border-slate-100 text-xs">
            <span className="text-slate-500 block mb-1">Allergies & Avoided Foods:</span>
            <div className="flex flex-wrap gap-1">
              {[...(userProfile.allergies || []), ...(userProfile.custom_allergies || [])].length >
              0 ? (
                [...(userProfile.allergies || []), ...(userProfile.custom_allergies || [])].map(
                  (a) => (
                    <span
                      key={a}
                      className="px-2 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold"
                    >
                      {a}
                    </span>
                  )
                )
              ) : (
                <span className="font-medium text-slate-400">None declared</span>
              )}
            </div>
          </div>

          <div className="py-2 text-xs">
            <span className="text-slate-500 block mb-1">Favorite Foods:</span>
            <p className="font-semibold text-slate-700">
              {(userProfile.food_likes || []).join(', ') || 'None specified'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
