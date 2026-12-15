import React, { useState } from 'react';
import {
  Bell,
  X,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  TrendingUp,
  Droplets,
  Flame,
  Leaf,
  ChevronRight,
  Loader2,
  ShieldAlert,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { DailyTargets, FoodItem, LoggedMeal, MessMenuDay, UserProfile } from '../../types/nutrition';
import { getWaterGlassesForDate } from '../../services/storageService';
import { getDayOfWeekFromDateString } from '../../utils/menuParser';

export interface NotificationItem {
  id: string;
  type: 'calorie_status' | 'protein_status' | 'fat_status' | 'carbs_status' | 'water_status';
  isHitting: boolean;
  title: string;
  message: string;
  metric: string;
  statusText: string;
  severity: 'success' | 'warning' | 'info';
}

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  loggedMeals: LoggedMeal[];
  selectedDate: string;
  dailyTargets: DailyTargets;
  userProfile: UserProfile;
  storeItems: FoodItem[];
  messMenu: Record<string, MessMenuDay>;
  onNavigateToDailyPlan?: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  loggedMeals,
  selectedDate,
  dailyTargets,
  userProfile,
  storeItems,
  messMenu,
  onNavigateToDailyPlan,
}) => {
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);
  const [isLoadingAdvice, setIsLoadingAdvice] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<{
    title: string;
    status: string;
    summary: string;
    goodOptions: { name: string; store: string; cost: string; benefit: string }[];
    thingsToAvoid: string[];
    studentTip: string;
  } | null>(null);

  if (!isOpen) return null;

  // Calculate today's consumed totals
  const todayMeals = loggedMeals.filter((m) => m.date === selectedDate);
  const totalCals = todayMeals.reduce((acc, m) => acc + m.total_calories, 0);
  const totalProt = todayMeals.reduce((acc, m) => acc + m.total_protein, 0);
  const totalCarbs = todayMeals.reduce((acc, m) => acc + m.total_carbs, 0);
  const totalFat = todayMeals.reduce((acc, m) => acc + m.total_fat, 0);
  const waterGlasses = getWaterGlassesForDate(selectedDate);

  // Derive notifications based on targets
  const notifications: NotificationItem[] = [];

  // Calorie Notification
  const calDiff = totalCals - dailyTargets.calories;
  if (Math.abs(calDiff) <= 200 && totalCals > 0) {
    notifications.push({
      id: 'notif_cal_hit',
      type: 'calorie_status',
      isHitting: true,
      title: '🎯 Calorie Target on Track',
      message: `You are hitting your daily calorie target perfectly (${totalCals.toFixed(1)} / ${dailyTargets.calories.toFixed(1)} kcal).`,
      metric: `${totalCals.toFixed(1)} kcal`,
      statusText: 'Hitting Target',
      severity: 'success',
    });
  } else if (calDiff < -200) {
    notifications.push({
      id: 'notif_cal_under',
      type: 'calorie_status',
      isHitting: false,
      title: '⚠️ Calorie Target Deficit',
      message: `You are currently ${Math.abs(calDiff).toFixed(1)} kcal short of your target (${totalCals.toFixed(1)} / ${dailyTargets.calories.toFixed(1)} kcal). Click to see smart additions.`,
      metric: `${Math.abs(calDiff).toFixed(1)} kcal left`,
      statusText: 'Under Target',
      severity: 'warning',
    });
  } else {
    notifications.push({
      id: 'notif_cal_over',
      type: 'calorie_status',
      isHitting: false,
      title: '⚠️ Calorie Target Exceeded',
      message: `You have consumed +${calDiff.toFixed(1)} kcal over your target (${totalCals.toFixed(1)} / ${dailyTargets.calories.toFixed(1)} kcal). Click to see how to balance next time.`,
      metric: `+${calDiff.toFixed(1)} kcal excess`,
      statusText: 'Exceeded Target',
      severity: 'warning',
    });
  }

  // Protein Notification
  const protDiff = totalProt - dailyTargets.protein_g;
  if (totalProt >= dailyTargets.protein_g * 0.9) {
    notifications.push({
      id: 'notif_prot_hit',
      type: 'protein_status',
      isHitting: true,
      title: '💪 Protein Target Hitting Strong',
      message: `Great discipline! You have consumed ${totalProt.toFixed(1)}g of your ${dailyTargets.protein_g.toFixed(1)}g protein target.`,
      metric: `${totalProt.toFixed(1)}g / ${dailyTargets.protein_g.toFixed(1)}g`,
      statusText: 'Target Hit',
      severity: 'success',
    });
  } else {
    notifications.push({
      id: 'notif_prot_gap',
      type: 'protein_status',
      isHitting: false,
      title: '⚠️ Protein Gap Alert',
      message: `You need ${Math.abs(protDiff).toFixed(1)}g more protein today (${totalProt.toFixed(1)}g logged vs ${dailyTargets.protein_g.toFixed(1)}g target). Click for high-protein canteen add-ons.`,
      metric: `${Math.abs(protDiff).toFixed(1)}g short`,
      statusText: 'Below Target',
      severity: 'warning',
    });
  }

  // Fat Notification
  const fatDiff = totalFat - dailyTargets.fat_g;
  if (fatDiff > 15) {
    notifications.push({
      id: 'notif_fat_high',
      type: 'fat_status',
      isHitting: false,
      title: '⚠️ Fat Intake Above Target',
      message: `Fat intake is ${totalFat.toFixed(1)}g (Target: ${dailyTargets.fat_g.toFixed(1)}g). Click to see what to avoid next meal.`,
      metric: `+${fatDiff.toFixed(1)}g excess fat`,
      statusText: 'Over Target',
      severity: 'warning',
    });
  } else {
    notifications.push({
      id: 'notif_fat_good',
      type: 'fat_status',
      isHitting: true,
      title: '🥗 Healthy Fat Balance',
      message: `Fat intake is well regulated at ${totalFat.toFixed(1)}g of ${dailyTargets.fat_g.toFixed(1)}g target.`,
      metric: `${totalFat.toFixed(1)}g`,
      statusText: 'Balanced',
      severity: 'success',
    });
  }

  // Water Hydration Notification
  if (waterGlasses >= 8) {
    notifications.push({
      id: 'notif_water_good',
      type: 'water_status',
      isHitting: true,
      title: '💧 Daily Hydration Target Reached',
      message: `Excellent! You logged ${waterGlasses} glasses (2.0L+) of water today.`,
      metric: `${waterGlasses}/8 glasses`,
      statusText: 'Hydrated',
      severity: 'success',
    });
  } else {
    notifications.push({
      id: 'notif_water_need',
      type: 'water_status',
      isHitting: false,
      title: '💧 Hydration Check',
      message: `You have logged ${waterGlasses} of 8 glasses of water. Remember to drink 1 glass between classes!`,
      metric: `${8 - waterGlasses} glasses left`,
      statusText: 'Incomplete',
      severity: 'info',
    });
  }

  // Fetch Gemini intelligence on clicking a notification
  const handleNotificationClick = async (notif: NotificationItem) => {
    setSelectedNotification(notif);
    setIsLoadingAdvice(true);
    setAiAdvice(null);

    const dayName = getDayOfWeekFromDateString(selectedDate);
    const dayMenu = messMenu[dayName] || Object.values(messMenu)[0];
    const currentDishes = dayMenu ? Object.values(dayMenu.meals).flatMap((m) => m.dishes) : [];

    try {
      const res = await fetch('/api/gemini/notification-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notificationType: notif.type,
          notificationMessage: `${notif.title}: ${notif.message}`,
          todayTotals: {
            calories: totalCals,
            protein: totalProt,
            carbs: totalCarbs,
            fat: totalFat,
          },
          dailyTargets,
          userProfile,
          storeItems,
          messDishes: currentDishes,
        }),
      });

      const data = await res.json();
      if (data.success && data.advice) {
        setAiAdvice(data.advice);
      }
    } catch (e) {
      console.error('Failed to get notification advice:', e);
    } finally {
      setIsLoadingAdvice(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl border border-slate-200 flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-emerald-50 via-teal-50 to-orange-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500 text-white flex items-center justify-center shadow-xs">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900">
                  Nutrition Target Intelligence Notifications
                </h3>
                <span className="text-[10px] font-bold bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full">
                  Gemini AI
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time evaluation of whether you are hitting targets today. Click any notification for Gemini options & avoidance tips.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 hover:bg-white rounded-xl text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Notification List */}
          <div className="space-y-2.5">
            {notifications.map((notif) => {
              const isSelected = selectedNotification?.id === notif.id;
              return (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'border-orange-500 bg-orange-50/40 shadow-xs ring-2 ring-orange-500/20'
                      : notif.isHitting
                      ? 'border-emerald-200 bg-emerald-50/30 hover:border-emerald-300'
                      : 'border-amber-200 bg-amber-50/30 hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {notif.isHitting ? (
                        <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                          <AlertTriangle className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-slate-900">{notif.title}</h4>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.2 rounded-full ${
                            notif.isHitting
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {notif.statusText}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {notif.message}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-center">
                    <span className="text-[11px] font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                      {notif.metric}
                    </span>
                    <button
                      type="button"
                      className="text-orange-500 hover:text-orange-600 p-1"
                      title="Ask Gemini"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gemini AI Advice Card when a notification is clicked */}
          {selectedNotification && (
            <div className="mt-4 p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-xl space-y-4 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center justify-between border-b border-slate-700/80 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-orange-400 animate-spin" />
                  <span className="text-xs font-black uppercase tracking-wider text-orange-300">
                    Gemini Intelligence Advice
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-300">
                  {selectedNotification.title}
                </span>
              </div>

              {isLoadingAdvice ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-300">
                  <Loader2 className="w-6 h-6 animate-spin text-orange-400" />
                  <p className="text-xs">Analyzing campus menu & verified foods for you...</p>
                </div>
              ) : aiAdvice ? (
                <div className="space-y-4">
                  {/* Assessment */}
                  <div className="text-xs text-slate-200 leading-relaxed bg-white/5 p-3 rounded-xl border border-white/10">
                    <span className="font-bold text-white">Status Assessment: </span>
                    {aiAdvice.summary}
                  </div>

                  {/* Options that could be good for you */}
                  <div>
                    <h5 className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5 mb-2">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>Recommended Options That Could Be Good For You:</span>
                    </h5>
                    <div className="space-y-2">
                      {aiAdvice.goodOptions.map((opt, i) => (
                        <div
                          key={i}
                          className="bg-white/10 rounded-xl p-2.5 border border-white/10 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <span className="font-bold text-white">{opt.name}</span>
                            <span className="text-[10px] text-slate-400 ml-1.5">({opt.store})</span>
                            <p className="text-[11px] text-emerald-200 mt-0.5">{opt.benefit}</p>
                          </div>
                          <span className="font-bold text-orange-300 shrink-0 text-xs bg-black/30 px-2 py-0.5 rounded-md">
                            {opt.cost}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* What you could avoid next time */}
                  <div>
                    <h5 className="text-xs font-extrabold text-amber-400 flex items-center gap-1.5 mb-2">
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span>What You Could Avoid Next Time:</span>
                    </h5>
                    <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside bg-white/5 p-3 rounded-xl border border-white/10">
                      {aiAdvice.thingsToAvoid.map((item, i) => (
                        <li key={i} className="leading-relaxed">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Student Tip */}
                  <div className="text-[11px] text-cyan-200 bg-cyan-950/60 p-2.5 rounded-xl border border-cyan-800 flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span><strong>Campus Tip:</strong> {aiAdvice.studentTip}</span>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Powered by verified ICMR-NIN nutrition data & Gemini 3.8 Flash.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
