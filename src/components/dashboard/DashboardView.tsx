import React, { useState } from 'react';
import {
  Flame,
  Leaf,
  Droplet,
  Sparkles,
  Calendar,
  ChevronRight,
  Plus,
  ArrowUpRight,
  CheckCircle2,
  Upload,
  ShoppingBag,
  History,
  User,
  Clock,
  Check,
} from 'lucide-react';
import {
  DailyTargets,
  LoggedMeal,
  MealCategory,
  MessMenuDay,
  UserProfile,
} from '../../types/nutrition';
import { calculateNutrientProgress } from '../../utils/nutritionCalculator';
import { getDayOfWeekFromDateString } from '../../utils/menuParser';
import { WaterTracker } from './WaterTracker';

interface DashboardViewProps {
  userProfile: UserProfile;
  dailyTargets: DailyTargets;
  messMenu: Record<string, MessMenuDay>;
  loggedMeals: LoggedMeal[];
  selectedDate: string;
  onDateChange: (d: string) => void;
  onNavigate: (view: string, extra?: any) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  userProfile,
  dailyTargets,
  messMenu,
  loggedMeals,
  selectedDate,
  onDateChange,
  onNavigate,
}) => {
  const [selectedMealCategory, setSelectedMealCategory] =
    useState<MealCategory>('Dinner');

  // Compute day of week safely without timezone shifts
  const dayName = getDayOfWeekFromDateString(selectedDate);
  const publishedDays = Object.keys(messMenu);
  const activeDayKey = messMenu[dayName] ? dayName : (publishedDays[0] || 'Monday');

  const currentDayMenu = messMenu[activeDayKey];
  const activeMeal = currentDayMenu?.meals[selectedMealCategory];

  // Deduplicate active meal dishes by name so no repetitive items are shown
  const activeMealDishes = (activeMeal?.dishes || []).filter((dish, idx, arr) => {
    return arr.findIndex((d) => d.name.trim().toLowerCase() === dish.name.trim().toLowerCase()) === idx;
  });

  // Meals logged today
  const todayMeals = loggedMeals.filter((m) => m.date === selectedDate);
  const loggedCalories = todayMeals.reduce((acc, m) => acc + m.total_calories, 0);
  const loggedProtein = todayMeals.reduce((acc, m) => acc + m.total_protein, 0);
  const loggedCarbs = todayMeals.reduce((acc, m) => acc + m.total_carbs, 0);
  const loggedFat = todayMeals.reduce((acc, m) => acc + m.total_fat, 0);
  const loggedFibre = todayMeals.reduce((acc, m) => acc + m.total_fibre, 0);
  const totalCost = todayMeals.reduce((acc, m) => acc + m.additional_cost_inr, 0);

  const calProgress = calculateNutrientProgress(loggedCalories, dailyTargets.calories);
  const protProgress = calculateNutrientProgress(loggedProtein, dailyTargets.protein_g);
  const carbsProgress = calculateNutrientProgress(loggedCarbs, dailyTargets.carbs_g);
  const fatProgress = calculateNutrientProgress(loggedFat, dailyTargets.fat_g);
  const fibreProgress = calculateNutrientProgress(loggedFibre, dailyTargets.fibre_g);

  const dateObj = new Date(selectedDate + 'T12:00:00');
  const formattedDate = dateObj.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Top Greeting Banner matching screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            Good morning, {(userProfile.name?.trim() || 'Student').split(' ')[0]}!
            <span className="text-2xl">👋</span>
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Here's your nutrition overview and today's mess menu.
          </p>
        </div>

        {/* Date Selector Pill */}
        <div className="flex items-center gap-2.5 bg-white border border-slate-200/90 shadow-2xs px-4 py-2 rounded-2xl w-fit">
          <Calendar className="w-4 h-4 text-orange-500" />
          <span className="text-xs font-bold text-slate-800">{formattedDate}</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="text-xs font-semibold text-slate-600 bg-transparent focus:outline-none cursor-pointer border-l border-slate-200 pl-2"
          />
        </div>
      </div>

      {/* Daily Targets Cards Row matching screenshot */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Your Daily Targets (Estimated)
          </h2>
          <span className="text-[11px] text-slate-500">
            Intake: {loggedCalories} / {dailyTargets.calories} kcal ({calProgress.percentage}%)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {/* Calories */}
          <div className="bg-[#FFF8F3] border border-orange-200/70 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-600">
                <Flame className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-orange-950">Calories</span>
            </div>
            <div className="text-xl font-black text-slate-900">
              {dailyTargets.calories.toLocaleString()} <span className="text-xs font-semibold text-slate-500">kcal</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">(±200)</div>
            {/* Progress Bar */}
            <div className="mt-3">
              <div className="w-full h-1.5 bg-orange-200/40 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, calProgress.percentage)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>{loggedCalories} kcal</span>
                <span>{calProgress.isExcess ? `+${calProgress.excess}` : `${calProgress.remaining} left`}</span>
              </div>
            </div>
          </div>

          {/* Protein */}
          <div className="bg-[#F0FDF4] border border-emerald-200/70 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                <Leaf className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-emerald-950">Protein</span>
            </div>
            <div className="text-xl font-black text-slate-900">
              {dailyTargets.protein_g} <span className="text-xs font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">(±20)</div>
            <div className="mt-3">
              <div className="w-full h-1.5 bg-emerald-200/40 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, protProgress.percentage)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>{loggedProtein}g</span>
                <span>{protProgress.isExcess ? `+${protProgress.excess}g` : `${protProgress.remaining}g left`}</span>
              </div>
            </div>
          </div>

          {/* Carbs */}
          <div className="bg-[#F0F9FF] border border-sky-200/70 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-sky-500/10 flex items-center justify-center text-sky-600">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-sky-950">Carbs</span>
            </div>
            <div className="text-xl font-black text-slate-900">
              {dailyTargets.carbs_g} <span className="text-xs font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">(±15)</div>
            <div className="mt-3">
              <div className="w-full h-1.5 bg-sky-200/40 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, carbsProgress.percentage)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>{loggedCarbs}g</span>
                <span>{carbsProgress.remaining}g left</span>
              </div>
            </div>
          </div>

          {/* Fat */}
          <div className="bg-[#FEFCE8] border border-amber-200/70 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600">
                <Droplet className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-amber-950">Fat</span>
            </div>
            <div className="text-xl font-black text-slate-900">
              {dailyTargets.fat_g} <span className="text-xs font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">(±15)</div>
            <div className="mt-3">
              <div className="w-full h-1.5 bg-amber-200/40 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, fatProgress.percentage)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>{loggedFat}g</span>
                <span>{fatProgress.remaining}g left</span>
              </div>
            </div>
          </div>

          {/* Fibre */}
          <div className="bg-[#FAF5FF] border border-purple-200/70 rounded-2xl p-4 shadow-2xs col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-600">
                <Leaf className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-purple-950">Fibre</span>
            </div>
            <div className="text-xl font-black text-slate-900">
              {dailyTargets.fibre_g} <span className="text-xs font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">(±10)</div>
            <div className="mt-3">
              <div className="w-full h-1.5 bg-purple-200/40 rounded-full overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, fibreProgress.percentage)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>{loggedFibre}g</span>
                <span>{fibreProgress.remaining}g left</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Water Tracking Section (User Request #5) */}
      <WaterTracker selectedDate={selectedDate} />

      {/* Main Grid: Left Mess Menu + Right Actions & Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Today's Mess Menu Card (8 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Today's Mess Menu</h2>
                <p className="text-xs text-slate-500">Select a meal to get personalized recommendations</p>
              </div>

              {/* Day badge */}
              <span className="text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200/70 px-3 py-1 rounded-full">
                {dayName}'s Menu
              </span>
            </div>

            {/* Meal Tabs matching screenshot: Breakfast, Lunch, Snacks, Dinner */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl mb-6 overflow-x-auto">
              {(['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as MealCategory[]).map((cat) => {
                const isActive = selectedMealCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedMealCategory(cat)}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-orange-500 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Active Meal Content Card */}
            {activeMeal ? (
              <div className="border border-slate-200/90 rounded-2xl p-4 sm:p-5 bg-slate-50/50 hover:bg-slate-50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  {/* Dish Thumbnail */}
                  <div className="w-full sm:w-28 h-28 rounded-2xl overflow-hidden shrink-0 bg-slate-200 shadow-xs relative">
                    <img
                      src={
                        activeMeal.image_url ||
                        'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80'
                      }
                      alt={activeMeal.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Dish Info */}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-extrabold text-slate-900">{selectedMealCategory}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          activeMeal.dishes.some((d) => d.diet_type === 'non_vegetarian')
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {activeMeal.dishes.some((d) => d.diet_type === 'non_vegetarian')
                          ? 'Non-Vegetarian'
                          : 'Vegetarian'}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                        {activeMeal.timings || 'Campus Mess'}
                      </span>
                    </div>

                    <h3 className="text-lg font-black text-slate-900 tracking-tight">
                      {activeMeal.name}
                    </h3>

                    <ul className="mt-2 space-y-1">
                      {activeMealDishes.map((dish) => (
                        <li key={dish.id} className="text-xs text-slate-600 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-500"></span>
                          <span className="font-semibold text-slate-800">{dish.name}</span>
                          <span className="text-slate-400">({dish.standard_serving})</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* View Details / Build Meal Button */}
                <div className="mt-5 pt-4 border-t border-slate-200/80 flex items-center justify-between">
                  <div className="text-xs text-slate-500">
                    Prepaid base: <span className="font-bold text-emerald-600">₹0 extra</span>
                  </div>
                  <button
                    onClick={() =>
                      onNavigate('daily_plan', { mealCategory: selectedMealCategory, dayName })
                    }
                    className="bg-white hover:bg-orange-50 border border-orange-300 text-orange-600 font-bold px-5 py-2.5 rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <span>View Details & Build Meal</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs">
                No menu configured for this meal slot.
              </div>
            )}
          </div>

          {/* Quick notice */}
          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500 bg-orange-50/60 p-3 rounded-xl border border-orange-100">
            <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
            <span>
              Tip: Adjust portions or pick up to 2 canteen add-ons in the Daily Plan to hit your protein target!
            </span>
          </div>
        </div>

        {/* Right Column: Quick Actions & Profile Summary (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Quick Actions Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Quick Actions
            </h2>

            <div className="space-y-2">
              <button
                onClick={() => onNavigate('daily_plan')}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-orange-50 hover:bg-orange-100/70 border border-orange-200/80 text-orange-950 font-semibold text-xs transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <span className="font-bold">Build a Meal & Adjust Portions</span>
                </div>
                <ChevronRight className="w-4 h-4 text-orange-400 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                onClick={() => onNavigate('upload_menu')}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 font-semibold text-xs transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center">
                    <Upload className="w-4 h-4" />
                  </div>
                  <span>Upload Mess Menu</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                onClick={() => onNavigate('upload_menu')}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 font-semibold text-xs transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <span>Manage Store Items (Canteen & Fresh)</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                onClick={() => onNavigate('history')}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 font-semibold text-xs transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center">
                    <History className="w-4 h-4" />
                  </div>
                  <span>View Meal History & Analytics</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          {/* Profile Summary Card matching screenshot */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Your Profile Summary
              </h2>
              <button
                onClick={() => onNavigate('profile')}
                className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1"
              >
                <span>Edit Profile</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Goal:</span>
                <span className="font-bold text-slate-900 capitalize">
                  {userProfile.goal.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Dietary Preference:</span>
                <span className="font-bold text-slate-900 capitalize">
                  {userProfile.diet_preference.replace('_', '-')}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-500">Add-on Budget:</span>
                <span className="font-bold text-slate-900">
                  ₹{userProfile.budget_per_addon_inr} / meal
                </span>
              </div>
            </div>

            {/* Green Badge: You're all set! */}
            <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/70 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-emerald-950">You're all set!</p>
                <p className="text-[11px] text-emerald-800 leading-relaxed mt-0.5">
                  Your profile is complete. Start exploring meal recommendations and tracking actual food intake.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Today's Logged Meals Activity */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Today's Logged Meals ({formattedDate})
            </h2>
            <p className="text-xs text-slate-500">
              Food items you have actually consumed and logged today
            </p>
          </div>
          <button
            onClick={() => onNavigate('daily_plan')}
            className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log a Meal</span>
          </button>
        </div>

        {todayMeals.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {todayMeals.map((meal) => (
              <div key={meal.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-orange-100/60 text-orange-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                    {meal.meal_category.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{meal.meal_category}:</span>
                      <span className="text-xs font-semibold text-slate-700">{meal.mess_base_name}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-2">
                      <span>{meal.total_calories} kcal</span>
                      <span>•</span>
                      <span>{meal.total_protein}g protein</span>
                      <span>•</span>
                      <span>{meal.total_carbs}g carbs</span>
                      {meal.additional_cost_inr > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-orange-600 font-semibold">₹{meal.additional_cost_inr} spent</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => onNavigate('daily_plan', { editMealId: meal.id })}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    Edit Portions
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-xs font-semibold text-slate-600">No meals logged yet for this date.</p>
            <p className="text-[11px] text-slate-400 mt-1">
              Click "Log a Meal" to build today's intake from the mess menu or add store items.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
