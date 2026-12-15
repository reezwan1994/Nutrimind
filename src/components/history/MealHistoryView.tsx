import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Download,
  Flame,
  Leaf,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Trash2,
  Edit2,
  Plus,
  FileText,
  IndianRupee,
  PieChart as PieIcon,
  Send,
  Loader2,
  Bot,
  User,
  CheckCircle2,
  MessageSquare,
  HelpCircle,
  Droplets,
  Clock,
  Check,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from 'recharts';
import { DailyTargets, FoodItem, LoggedMeal, UserProfile } from '../../types/nutrition';
import { calculateNutrientProgress } from '../../utils/nutritionCalculator';
import { downloadDailyIntakePdf, downloadRangeReportPdf } from '../../utils/pdfExport';
import {
  getSavedWaterLogs,
  addWaterLog,
  deleteWaterLog,
  subscribeToStorage,
  WaterLogItem,
} from '../../services/storageService';

interface MealHistoryViewProps {
  userProfile: UserProfile;
  dailyTargets: DailyTargets;
  loggedMeals: LoggedMeal[];
  storeItems: FoodItem[];
  selectedDate: string;
  onEditMeal: (mealId: string) => void;
  onDeleteMeal: (mealId: string) => void;
  onNavigate: (view: string, extra?: any) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const MealHistoryView: React.FC<MealHistoryViewProps> = ({
  userProfile,
  dailyTargets,
  loggedMeals,
  storeItems,
  selectedDate,
  onEditMeal,
  onDeleteMeal,
  onNavigate,
}) => {
  const [dateFilter, setDateFilter] = useState<'today' | '7days' | '30days'>('7days');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Filter meals based on range
  const filteredMeals = useMemo(() => {
    const today = new Date(selectedDate);

    if (dateFilter === 'today') {
      return loggedMeals.filter((m) => m.date === selectedDate);
    }

    const daysBack = dateFilter === '7days' ? 7 : 30;
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - daysBack);

    return loggedMeals.filter((m) => {
      const mealDate = new Date(m.date);
      return mealDate >= cutoff && mealDate <= today;
    });
  }, [loggedMeals, selectedDate, dateFilter]);

  // Aggregate today's stats for "Today's Nutrition Intelligence"
  const todayMeals = useMemo(() => {
    return loggedMeals.filter((m) => m.date === selectedDate);
  }, [loggedMeals, selectedDate]);

  const todayTotals = useMemo(() => {
    return {
      calories: todayMeals.reduce((acc, m) => acc + m.total_calories, 0),
      protein: todayMeals.reduce((acc, m) => acc + m.total_protein, 0),
      carbs: todayMeals.reduce((acc, m) => acc + m.total_carbs, 0),
      fat: todayMeals.reduce((acc, m) => acc + m.total_fat, 0),
      fibre: todayMeals.reduce((acc, m) => acc + m.total_fibre, 0),
      iron: todayMeals.reduce((acc, m) => acc + (m.total_micronutrients.iron_mg || 0), 0),
      calcium: todayMeals.reduce((acc, m) => acc + (m.total_micronutrients.calcium_mg || 0), 0),
      vitamin_c: todayMeals.reduce((acc, m) => acc + (m.total_micronutrients.vitamin_c_mg || 0), 0),
      additional_cost_inr: todayMeals.reduce((acc, m) => acc + (m.additional_cost_inr || 0), 0),
    };
  }, [todayMeals]);

  const calProgress = calculateNutrientProgress(todayTotals.calories, dailyTargets.calories);
  const protProgress = calculateNutrientProgress(todayTotals.protein, dailyTargets.protein_g);
  const carbsProgress = calculateNutrientProgress(todayTotals.carbs, dailyTargets.carbs_g);
  const fatProgress = calculateNutrientProgress(todayTotals.fat, dailyTargets.fat_g);
  const fibreProgress = calculateNutrientProgress(todayTotals.fibre, dailyTargets.fibre_g);

  // Water Hydration State (User Request #1)
  const [waterLogs, setWaterLogs] = useState<WaterLogItem[]>([]);
  const [customWaterMl, setCustomWaterMl] = useState<string>('');
  const [customWaterLabel, setCustomWaterLabel] = useState<string>('');

  useEffect(() => {
    setWaterLogs(getSavedWaterLogs());
    const unsubscribe = subscribeToStorage(() => {
      setWaterLogs(getSavedWaterLogs());
    });
    return () => unsubscribe();
  }, []);

  const targetGlasses = userProfile.water_intake_target_glasses || 8;
  const targetWaterMl = targetGlasses * 250;

  // Today's water logs
  const todayWaterLogs = useMemo(() => {
    return waterLogs.filter((l) => l.date === selectedDate);
  }, [waterLogs, selectedDate]);

  const todayWaterMl = useMemo(() => {
    return todayWaterLogs.reduce((sum, l) => sum + l.amountMl, 0);
  }, [todayWaterLogs]);

  const todayWaterGlasses = Math.round((todayWaterMl / 250) * 10) / 10;
  const waterProgress = calculateNutrientProgress(todayWaterMl, targetWaterMl);

  // Water Chart Data for Selected Date Range
  const { periodWaterData, periodWaterTotalMl, periodAvgWaterMl, hydrationGoalMetDays } = useMemo(() => {
    const base = new Date(selectedDate);

    type WaterDataPoint = { displayDate: string; intakeMl: number; glasses: number; label?: string; date?: string };

    if (dateFilter === 'today') {
      const data: WaterDataPoint[] = todayWaterLogs.map((log) => ({
        displayDate: log.time,
        intakeMl: log.amountMl,
        glasses: log.glasses,
        label: log.label,
      }));

      const chartPoints: WaterDataPoint[] =
        data.length > 0
          ? data
          : [
              { displayDate: 'Morning', intakeMl: 0, glasses: 0, label: 'No logs' },
              { displayDate: 'Noon', intakeMl: 0, glasses: 0, label: 'No logs' },
              { displayDate: 'Evening', intakeMl: 0, glasses: 0, label: 'No logs' },
            ];

      return {
        periodWaterData: chartPoints,
        periodWaterTotalMl: todayWaterMl,
        periodAvgWaterMl: todayWaterMl,
        hydrationGoalMetDays: todayWaterMl >= targetWaterMl ? 1 : 0,
      };
    }

    const daysCount = dateFilter === '7days' ? 7 : 30;
    const dayMap: Record<string, WaterDataPoint> = {};

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const display = `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`;
      dayMap[iso] = { date: iso, displayDate: display, intakeMl: 0, glasses: 0, label: `${display} Intake` };
    }

    waterLogs.forEach((l) => {
      if (dayMap[l.date]) {
        dayMap[l.date].intakeMl += l.amountMl;
        dayMap[l.date].glasses = Math.round((dayMap[l.date].intakeMl / 250) * 10) / 10;
      }
    });

    const data: WaterDataPoint[] = Object.values(dayMap);
    const sumMl = data.reduce((acc, d) => acc + d.intakeMl, 0);
    const metCount = data.filter((d) => d.intakeMl >= targetWaterMl).length;

    return {
      periodWaterData: data,
      periodWaterTotalMl: sumMl,
      periodAvgWaterMl: sumMl / daysCount,
      hydrationGoalMetDays: metCount,
    };
  }, [waterLogs, selectedDate, dateFilter, todayWaterLogs, todayWaterMl, targetWaterMl]);

  // Quick log water handlers
  const handleQuickAddWater = (
    amountMl: number,
    containerType: 'Glass' | 'Bottle' | 'Shaker' | 'Flask' | 'Custom',
    label?: string
  ) => {
    addWaterLog({
      date: selectedDate,
      amountMl,
      containerType,
      label: label || `${amountMl} ml (${containerType})`,
    });
  };

  const handleCustomAddWater = () => {
    const ml = parseFloat(customWaterMl);
    if (isNaN(ml) || ml <= 0) return;
    addWaterLog({
      date: selectedDate,
      amountMl: Math.round(ml),
      containerType: 'Custom',
      label: customWaterLabel.trim() || `${Math.round(ml)} ml (Custom)`,
    });
    setCustomWaterMl('');
    setCustomWaterLabel('');
  };

  const handleDeleteWaterLog = (id: string) => {
    deleteWaterLog(id);
  };

  // Calculate dynamic Calorie Intake & Average based on selected range (today, 7days, 30days)
  const { barChartData, averageCalories, totalPeriodCost, avgCostPerDay } = useMemo(() => {
    const base = new Date(selectedDate);

    if (dateFilter === 'today') {
      // For 'today', group by meal category
      const categories = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
      const mealMap: Record<string, number> = {
        Breakfast: 0,
        Lunch: 0,
        Snacks: 0,
        Dinner: 0,
      };
      let dayCost = 0;

      todayMeals.forEach((m) => {
        mealMap[m.meal_category] = (mealMap[m.meal_category] || 0) + m.total_calories;
        dayCost += m.additional_cost_inr || 0;
      });

      const data = categories.map((cat) => ({
        displayDate: cat,
        intake: Math.round(mealMap[cat]),
        cost: todayMeals.filter((m) => m.meal_category === cat).reduce((acc, m) => acc + (m.additional_cost_inr || 0), 0),
      }));

      const todaySum = todayTotals.calories;
      return {
        barChartData: data,
        averageCalories: todaySum,
        totalPeriodCost: dayCost,
        avgCostPerDay: dayCost,
      };
    }

    // For 7 days or 30 days
    const daysCount = dateFilter === '7days' ? 7 : 30;
    const dayMap: Record<string, { date: string; displayDate: string; intake: number; cost: number }> = {};

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const display = `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`;
      dayMap[iso] = { date: iso, displayDate: display, intake: 0, cost: 0 };
    }

    filteredMeals.forEach((m) => {
      if (dayMap[m.date]) {
        dayMap[m.date].intake += m.total_calories;
        dayMap[m.date].cost += m.additional_cost_inr || 0;
      }
    });

    const data = Object.values(dayMap);
    const sumCals = data.reduce((acc, d) => acc + d.intake, 0);
    const sumCost = data.reduce((acc, d) => acc + d.cost, 0);

    return {
      barChartData: data,
      averageCalories: sumCals / daysCount,
      totalPeriodCost: sumCost,
      avgCostPerDay: sumCost / daysCount,
    };
  }, [dateFilter, selectedDate, todayMeals, filteredMeals, todayTotals]);

  // Daily budget baseline (3 meals * budget per addon)
  const dailyBudgetBaseline = (userProfile.budget_per_addon_inr || 30) * 3;

  // Donut chart data for Macronutrient Breakdown
  const donutData = useMemo(() => {
    const pCals = todayTotals.protein * 4;
    const cCals = todayTotals.carbs * 4;
    const fCals = todayTotals.fat * 9;
    const total = Math.max(1, pCals + cCals + fCals);

    return [
      { name: 'Protein', value: Math.round((pCals / total) * 100), color: '#10B981' }, // emerald
      { name: 'Carbs', value: Math.round((cCals / total) * 100), color: '#38BDF8' }, // sky
      { name: 'Fat', value: Math.round((fCals / total) * 100), color: '#F59E0B' }, // amber
    ];
  }, [todayTotals]);

  // Recommended Addons for Today (Quick Pick)
  const quickAddons = useMemo(() => {
    const preferredIds = [
      'store_boiled_egg',
      'store_banana',
      'store_fresh_paneer_50g',
      'store_roasted_chana_30g',
    ];
    return storeItems.filter((i) => preferredIds.includes(i.id));
  }, [storeItems]);

  const handleDelete = (id: string) => {
    onDeleteMeal(id);
    setDeleteConfirmId(null);
  };

  // Chatbot State for Meal History Analysis (User Request #6)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'init_1',
      role: 'assistant',
      text: `Hello ${userProfile.name.split(' ')[0]}! I'm your Gemini Nutrition & Cost Intelligence Coach. I've analyzed your ${dateFilter === 'today' ? 'today\'s meals' : dateFilter === '7days' ? 'last 7 days' : 'last 30 days'}. Ask me anything about your calorie consistency, protein gaps, or add-on spending!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);

  const handleSendChatMessage = async (textToSend?: string) => {
    const message = (textToSend || chatInput).trim();
    if (!message || isChatLoading) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      text: message,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const res = await fetch('/api/gemini/history-chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: message,
          chatHistory: chatMessages.slice(-6),
          userProfile,
          dailyTargets,
          dateFilter,
          filteredMeals,
          summaryStats: {
            avgCalories: averageCalories.toFixed(1),
            avgProtein: (filteredMeals.reduce((acc, m) => acc + m.total_protein, 0) / (dateFilter === 'today' ? 1 : dateFilter === '7days' ? 7 : 30)).toFixed(1),
            totalCost: totalPeriodCost.toFixed(1),
            avgCostPerDay: avgCostPerDay.toFixed(1),
          },
        }),
      });

      const data = await res.json();
      const replyText = data.reply || 'Analysis completed.';

      const botMsg: ChatMessage = {
        id: `bot_${Date.now()}`,
        role: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setChatMessages((prev) => [...prev, botMsg]);
    } catch (e) {
      console.error('Chat error:', e);
      setChatMessages((prev) => [
        ...prev,
        {
          id: `bot_err_${Date.now()}`,
          role: 'assistant',
          text: 'Unable to connect to nutrition intelligence coach right now. Please verify your connection.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Meal History & Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Sequential nutrition analysis, target baselines, cost metrics, and AI coaching.
          </p>
        </div>

        {/* Date Filter & Export Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-white border border-slate-200/90 rounded-2xl p-1 shadow-2xs">
            {(['today', '7days', '30days'] as const).map((range) => {
              const label =
                range === 'today'
                  ? 'Today'
                  : range === '7days'
                  ? 'Last 7 days'
                  : 'Last 30 days';
              const isActive = dateFilter === range;
              return (
                <button
                  key={range}
                  type="button"
                  onClick={() => setDateFilter(range)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-orange-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* PDF Downloads */}
          <button
            type="button"
            onClick={() => downloadDailyIntakePdf(selectedDate, todayMeals, userProfile, dailyTargets)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition-colors cursor-pointer"
            title="Download Daily Intake PDF"
          >
            <Download className="w-3.5 h-3.5 text-orange-500" />
            <span className="hidden sm:inline">Daily PDF</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadRangeReportPdf(
                dateFilter === '7days' ? 'Last 7 Days' : 'Last 30 Days',
                filteredMeals,
                userProfile,
                dailyTargets
              )
            }
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition-colors cursor-pointer"
            title="Download Date-Range Nutrition Report PDF"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Range PDF</span>
          </button>
        </div>
      </div>

      {/* Top Banner: Today's Nutrition Intelligence (Includes FAT and ALL units to 1 decimal) */}
      <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-emerald-50 rounded-3xl p-6 border border-orange-200/80 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-orange-500" />
            <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              Today's Nutrition Intelligence
            </h2>
          </div>
          <span className="text-xs font-bold text-slate-700">Date: {selectedDate} • Units to 1 Decimal</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 mt-4">
          {/* 1. Calories */}
          <div className="bg-white/95 rounded-2xl p-3.5 border border-slate-200/60 shadow-2xs text-center sm:text-left">
            <div className="text-[10px] text-slate-500 uppercase font-bold">Calories</div>
            <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
              {todayTotals.calories.toFixed(1)} / {dailyTargets.calories.toFixed(1)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">kcal</span>
            </div>
            <div className="text-[11px] font-semibold text-orange-600 mt-1">
              {calProgress.isExcess ? `+${calProgress.excess.toFixed(1)} kcal excess` : `${calProgress.remaining.toFixed(1)} kcal remaining`}
            </div>
          </div>

          {/* 2. Protein */}
          <div className="bg-white/95 rounded-2xl p-3.5 border border-slate-200/60 shadow-2xs text-center sm:text-left">
            <div className="text-[10px] text-slate-500 uppercase font-bold">Protein</div>
            <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
              {todayTotals.protein.toFixed(1)} / {dailyTargets.protein_g.toFixed(1)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] font-semibold text-emerald-600 mt-1">
              {protProgress.isExcess ? `+${protProgress.excess.toFixed(1)}g excess` : `${protProgress.remaining.toFixed(1)}g remaining`}
            </div>
          </div>

          {/* 3. Carbohydrates */}
          <div className="bg-white/95 rounded-2xl p-3.5 border border-slate-200/60 shadow-2xs text-center sm:text-left">
            <div className="text-[10px] text-slate-500 uppercase font-bold">Carbohydrates</div>
            <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
              {todayTotals.carbs.toFixed(1)} / {dailyTargets.carbs_g.toFixed(1)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] font-semibold text-sky-600 mt-1">
              {carbsProgress.isExcess ? `+${carbsProgress.excess.toFixed(1)}g excess` : `${carbsProgress.remaining.toFixed(1)}g remaining`}
            </div>
          </div>

          {/* 4. Total Fat (Explicitly requested by user) */}
          <div className="bg-white/95 rounded-2xl p-3.5 border border-slate-200/60 shadow-2xs text-center sm:text-left">
            <div className="text-[10px] text-slate-500 uppercase font-bold">Total Fat</div>
            <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
              {todayTotals.fat.toFixed(1)} / {dailyTargets.fat_g.toFixed(1)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] font-semibold text-amber-600 mt-1">
              {fatProgress.isExcess ? `+${fatProgress.excess.toFixed(1)}g excess` : `${fatProgress.remaining.toFixed(1)}g remaining`}
            </div>
          </div>

          {/* 5. Dietary Fibre */}
          <div className="bg-white/95 rounded-2xl p-3.5 border border-slate-200/60 shadow-2xs text-center sm:text-left">
            <div className="text-[10px] text-slate-500 uppercase font-bold">Dietary Fibre</div>
            <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
              {todayTotals.fibre.toFixed(1)} / {dailyTargets.fibre_g.toFixed(1)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">g</span>
            </div>
            <div className="text-[11px] font-semibold text-purple-600 mt-1">
              {fibreProgress.isExcess ? `+${fibreProgress.excess.toFixed(1)}g excess` : `${fibreProgress.remaining.toFixed(1)}g remaining`}
            </div>
          </div>

          {/* 6. Water Intake (User Request #1) */}
          <div className="bg-white/95 rounded-2xl p-3.5 border border-slate-200/60 shadow-2xs text-center sm:text-left">
            <div className="flex items-center justify-between">
              <div className="text-[10px] text-slate-500 uppercase font-bold">Water Intake</div>
              <Droplets className="w-3.5 h-3.5 text-cyan-500" />
            </div>
            <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
              {todayWaterMl.toFixed(0)} / {targetWaterMl}{' '}
              <span className="text-[10px] font-semibold text-slate-500">ml</span>
            </div>
            <div className="text-[11px] font-semibold text-cyan-600 mt-1">
              {todayWaterGlasses >= targetGlasses ? (
                <span className="text-emerald-600 font-bold">✓ Target Met ({todayWaterGlasses} gl)</span>
              ) : (
                `${(targetWaterMl - todayWaterMl).toFixed(0)} ml remaining`
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SEQUENTIAL CHARTS (TOP TO DOWN AS REQUESTED) */}
      <div className="space-y-8 flex flex-col">
        {/* CHART 1: Calorie Intake vs Baseline Target (With Dynamic Average) */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-500" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Calorie Intake vs Target Baseline
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Target is displayed as an orange baseline across {dateFilter === 'today' ? 'today\'s meals' : dateFilter === '7days' ? 'the last 7 days' : 'the last 30 days'}.
              </p>
            </div>

            {/* Dynamic Average based on selection */}
            <div className="bg-orange-50 border border-orange-200 rounded-2xl px-4 py-2 self-start sm:self-auto">
              <span className="text-[10px] font-bold text-orange-800 uppercase block">
                {dateFilter === 'today' ? "Today's Intake" : dateFilter === '7days' ? "Last 7 Days Average" : "Last 30 Days Average"}
              </span>
              <span className="text-sm font-black text-slate-900">
                Avg: <strong className="text-orange-600">{averageCalories.toFixed(1)}</strong> / {dailyTargets.calories.toFixed(1)} kcal
              </span>
            </div>
          </div>

          <div className="h-64 sm:h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} margin={{ top: 15, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="displayDate" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  formatter={(val: any) => [`${Number(val).toFixed(1)} kcal`, 'Consumed Calories']}
                  contentStyle={{ fontSize: '12px', borderRadius: '14px', border: '1px solid #E2E8F0' }}
                />
                {/* TARGET AS CLEAR BASELINE (User Request #6) */}
                <ReferenceLine
                  y={dailyTargets.calories}
                  stroke="#F97316"
                  strokeWidth={2.5}
                  strokeDasharray="4 4"
                  label={{
                    value: `Target Baseline: ${dailyTargets.calories.toFixed(1)} kcal`,
                    position: 'top',
                    fontSize: 11,
                    fontWeight: 'bold',
                    fill: '#EA580C',
                  }}
                />
                {/* Average baseline reference line */}
                <ReferenceLine
                  y={averageCalories}
                  stroke="#059669"
                  strokeWidth={1.5}
                  strokeDasharray="2 2"
                  label={{
                    value: `Avg: ${averageCalories.toFixed(1)} kcal`,
                    position: 'insideBottomRight',
                    fontSize: 10,
                    fill: '#059669',
                  }}
                />
                <Bar dataKey="intake" fill="#F97316" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-center gap-6 text-xs text-slate-500 pt-3 border-t border-slate-100 flex-wrap">
            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-xs bg-orange-500"></span> Consumed Intake
            </span>
            <span className="flex items-center gap-2">
              <span className="w-4 h-0.5 bg-orange-500 border-t-2 border-dashed"></span> Target Baseline ({dailyTargets.calories.toFixed(1)} kcal)
            </span>
            <span className="flex items-center gap-2">
              <span className="w-4 h-0.5 bg-emerald-600 border-t-2 border-dotted"></span> Average Intake ({averageCalories.toFixed(1)} kcal)
            </span>
          </div>
        </div>

        {/* CHART 2: Dedicated Cost Analysis Chart (User Request #6) */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                  <IndianRupee className="w-4 h-4" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Campus Add-on Cost Analysis
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Tracking additional spend at Canteen / Fresh & Green counters against your daily budget limit (Base mess food is ₹0 prepaid).
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-2">
                <span className="text-[10px] font-bold text-emerald-800 uppercase block">Total Spend</span>
                <span className="text-sm font-black text-slate-900">₹{totalPeriodCost.toFixed(1)}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2">
                <span className="text-[10px] font-bold text-slate-600 uppercase block">Avg / Day</span>
                <span className="text-sm font-black text-slate-900">₹{avgCostPerDay.toFixed(1)}</span>
              </div>
            </div>
          </div>

          <div className="h-64 sm:h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} margin={{ top: 15, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="displayDate" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="₹" />
                <Tooltip
                  formatter={(val: any) => [`₹${Number(val).toFixed(1)}`, 'Add-on Spend']}
                  contentStyle={{ fontSize: '12px', borderRadius: '14px', border: '1px solid #E2E8F0' }}
                />
                <ReferenceLine
                  y={dailyBudgetBaseline}
                  stroke="#10B981"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  label={{
                    value: `Daily Budget Limit: ₹${dailyBudgetBaseline.toFixed(1)}`,
                    position: 'top',
                    fontSize: 11,
                    fontWeight: 'bold',
                    fill: '#059669',
                  }}
                />
                <Bar dataKey="cost" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100 flex-wrap gap-2">
            <span>
              💡 Base mess food is included in your campus fee (₹0). Extra expenses occur only when adding eggs, paneer, or juices from campus counters.
            </span>
            <span className="font-semibold text-emerald-700">
              Budget Status: {avgCostPerDay <= dailyBudgetBaseline ? '✅ Within Student Budget' : '⚠️ Over Budget'}
            </span>
          </div>
        </div>

        {/* CHART 3: Macronutrient Breakdown Donut & Distribution */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <PieIcon className="w-5 h-5 text-sky-500" />
                <h3 className="text-base font-extrabold text-slate-900">Macronutrient Distribution</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Today's calorie split between Protein, Carbs, and Fat</p>
            </div>
            <span className="text-xs font-bold text-slate-700">{todayTotals.calories.toFixed(1)} total kcal</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="h-56 relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {donutData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => [`${val}%`, 'Calories']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-black text-slate-900">{todayTotals.calories.toFixed(1)}</span>
                <span className="text-[10px] font-semibold text-slate-400">kcal logged</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                  <span className="text-xs font-bold text-slate-900">Protein</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-black text-slate-900">{todayTotals.protein.toFixed(1)}g</span>
                  <span className="text-[10px] text-emerald-700 font-semibold ml-2">({donutData[0]?.value}%)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-sky-500"></span>
                  <span className="text-xs font-bold text-slate-900">Carbohydrates</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-black text-slate-900">{todayTotals.carbs.toFixed(1)}g</span>
                  <span className="text-[10px] text-sky-700 font-semibold ml-2">({donutData[1]?.value}%)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-amber-500"></span>
                  <span className="text-xs font-bold text-slate-900">Total Fat</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-black text-slate-900">{todayTotals.fat.toFixed(1)}g</span>
                  <span className="text-[10px] text-amber-700 font-semibold ml-2">({donutData[2]?.value}%)</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CHART 4: Water Hydration Analytics & Hydration Log (User Request #1) */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-cyan-100 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-100 text-cyan-600 flex items-center justify-center font-black">
                  <Droplets className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Water Hydration & Fluid Balance Analytics
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Sequential fluid tracking against your baseline ({targetWaterMl} ml / {targetGlasses} glasses), consistency trends, and interactive water log.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
              <div className="bg-cyan-50 border border-cyan-200 rounded-2xl px-3.5 py-1.5 text-center">
                <span className="text-[9px] font-bold text-cyan-800 uppercase block">Period Fluid</span>
                <span className="text-xs sm:text-sm font-black text-slate-900">
                  {periodWaterTotalMl.toFixed(0)} <span className="text-[10px] text-slate-500">ml</span>
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-1.5 text-center">
                <span className="text-[9px] font-bold text-slate-600 uppercase block">Daily Avg</span>
                <span className="text-xs sm:text-sm font-black text-slate-900">
                  {periodAvgWaterMl.toFixed(0)} <span className="text-[10px] text-slate-500">ml</span>
                </span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-1.5 text-center">
                <span className="text-[9px] font-bold text-emerald-800 uppercase block">Goal Met</span>
                <span className="text-xs sm:text-sm font-black text-emerald-700">
                  {hydrationGoalMetDays}/{periodWaterData.length} days
                </span>
              </div>
            </div>
          </div>

          {/* Water Intake Chart */}
          <div className="h-64 sm:h-72 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodWaterData} margin={{ top: 15, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="displayDate" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="ml" />
                <Tooltip
                  formatter={(val: any) => [
                    `${Number(val).toFixed(0)} ml (${(Number(val) / 250).toFixed(1)} glasses)`,
                    'Water Intake',
                  ]}
                  contentStyle={{ fontSize: '12px', borderRadius: '14px', border: '1px solid #E2E8F0' }}
                />
                <ReferenceLine
                  y={targetWaterMl}
                  stroke="#06B6D4"
                  strokeWidth={2.5}
                  strokeDasharray="4 4"
                  label={{
                    value: `Target: ${targetWaterMl} ml (${targetGlasses} glasses)`,
                    position: 'top',
                    fontSize: 11,
                    fontWeight: 'bold',
                    fill: '#0891B2',
                  }}
                />
                <ReferenceLine
                  y={periodAvgWaterMl}
                  stroke="#0284C7"
                  strokeWidth={1.5}
                  strokeDasharray="2 2"
                  label={{
                    value: `Avg: ${periodAvgWaterMl.toFixed(0)} ml`,
                    position: 'insideBottomRight',
                    fontSize: 10,
                    fill: '#0284C7',
                  }}
                />
                <Bar dataKey="intakeMl" fill="#06B6D4" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100 flex-wrap gap-2">
            <div className="flex items-center gap-4 flex-wrap">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-cyan-500"></span> Water Consumed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-cyan-500 border-t-2 border-dashed"></span> Target ({targetWaterMl} ml)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-sky-600 border-t-2 border-dotted"></span> Average ({periodAvgWaterMl.toFixed(0)} ml)
              </span>
            </div>
            <span className="font-bold text-cyan-800">
              Status:{' '}
              {todayWaterMl >= targetWaterMl
                ? '✅ Optimal Hydration Achieved'
                : `💧 ${(targetWaterMl - todayWaterMl).toFixed(0)} ml remaining`}
            </span>
          </div>

          {/* WATER HYDRATION LOG (User Request #1) */}
          <div className="bg-slate-50/80 rounded-2xl p-4 sm:p-5 border border-slate-200/70 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-cyan-600" />
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                  Water Hydration Log for {selectedDate}
                </h4>
              </div>
              <span className="text-xs font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-0.5 rounded-full">
                {todayWaterMl} ml ({todayWaterGlasses} glasses) logged today
              </span>
            </div>

            {/* Quick Log Presets */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-slate-500">Quick Log:</span>
              <button
                type="button"
                onClick={() => handleQuickAddWater(250, 'Glass', '1 Glass (250ml)')}
                className="text-xs font-bold text-cyan-800 bg-white hover:bg-cyan-50 border border-cyan-200 px-3 py-1.5 rounded-xl transition-all shadow-2xs hover:border-cyan-300 cursor-pointer flex items-center gap-1"
              >
                +250 ml (1 Glass)
              </button>
              <button
                type="button"
                onClick={() => handleQuickAddWater(500, 'Bottle', 'Water Bottle (500ml)')}
                className="text-xs font-bold text-cyan-800 bg-white hover:bg-cyan-50 border border-cyan-200 px-3 py-1.5 rounded-xl transition-all shadow-2xs hover:border-cyan-300 cursor-pointer flex items-center gap-1"
              >
                +500 ml (Bottle)
              </button>
              <button
                type="button"
                onClick={() => handleQuickAddWater(750, 'Shaker', 'Gym Shaker (750ml)')}
                className="text-xs font-bold text-cyan-800 bg-white hover:bg-cyan-50 border border-cyan-200 px-3 py-1.5 rounded-xl transition-all shadow-2xs hover:border-cyan-300 cursor-pointer flex items-center gap-1"
              >
                +750 ml (Shaker)
              </button>
              <button
                type="button"
                onClick={() => handleQuickAddWater(1000, 'Flask', 'Water Flask (1000ml)')}
                className="text-xs font-bold text-cyan-800 bg-white hover:bg-cyan-50 border border-cyan-200 px-3 py-1.5 rounded-xl transition-all shadow-2xs hover:border-cyan-300 cursor-pointer flex items-center gap-1"
              >
                +1,000 ml (Flask)
              </button>
            </div>

            {/* Custom Input Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200/60">
              <div className="flex items-center gap-2 flex-1">
                <input
                  type="number"
                  min="50"
                  step="50"
                  placeholder="Volume in ml (e.g. 350)"
                  value={customWaterMl}
                  onChange={(e) => setCustomWaterMl(e.target.value)}
                  className="w-40 bg-white border border-slate-200 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Container / Note (e.g. Lemon water)"
                  value={customWaterLabel}
                  onChange={(e) => setCustomWaterLabel(e.target.value)}
                  className="flex-1 bg-white border border-slate-200 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 rounded-xl px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <button
                type="button"
                onClick={handleCustomAddWater}
                disabled={!customWaterMl || parseFloat(customWaterMl) <= 0}
                className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition-colors shadow-2xs cursor-pointer shrink-0"
              >
                + Log Custom ml
              </button>
            </div>

            {/* Logged Water Entries for the Date */}
            <div className="pt-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                Hydration Entries Recorded for {selectedDate} ({todayWaterLogs.length})
              </span>
              {todayWaterLogs.length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {todayWaterLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200/70 text-xs hover:border-cyan-200 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1 font-semibold text-slate-500 text-[11px] min-w-[4.5rem]">
                          <Clock className="w-3 h-3 text-cyan-600" />
                          {log.time}
                        </span>
                        <span className="font-bold text-slate-800 bg-cyan-50 border border-cyan-100 px-2 py-0.5 rounded-md text-[11px]">
                          {log.amountMl} ml ({log.glasses} gl)
                        </span>
                        <span className="text-slate-600 text-[11px] truncate max-w-[12rem] sm:max-w-xs">
                          {log.label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteWaterLog(log.id)}
                        className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors cursor-pointer"
                        title="Remove water entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 bg-white/70 rounded-xl border border-dashed border-slate-200">
                  <p className="text-xs text-slate-500">
                    No hydration entries recorded for {selectedDate}.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleQuickAddWater(250, 'Glass', '1 Glass (250ml)')}
                    className="mt-1.5 text-xs font-bold text-cyan-600 hover:text-cyan-800 cursor-pointer"
                  >
                    + Log your first glass (250 ml)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CHART 4: Fibre & Micronutrients RDA Progress */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Leaf className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-extrabold text-slate-900">Fibre & Micronutrients (ICMR-NIN RDA)</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Progress toward daily essential vitamin and mineral recommendations</p>
            </div>
            <span className="text-xs font-semibold text-slate-400">Verified Database</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Fibre */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-800">Dietary Fibre</span>
                <span className="text-purple-700">{todayTotals.fibre.toFixed(1)}g / {dailyTargets.fibre_g.toFixed(1)}g</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full"
                  style={{ width: `${Math.min(100, (todayTotals.fibre / dailyTargets.fibre_g) * 100)}%` }}
                ></div>
              </div>
            </div>

            {/* Iron */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-800">Iron</span>
                <span className="text-emerald-700">{todayTotals.iron.toFixed(1)}mg / 17.0mg</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${Math.min(100, (todayTotals.iron / 17) * 100)}%` }}
                ></div>
              </div>
            </div>

            {/* Calcium */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-800">Calcium</span>
                <span className="text-sky-700">{todayTotals.calcium.toFixed(1)}mg / 1000.0mg</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full"
                  style={{ width: `${Math.min(100, (todayTotals.calcium / 1000) * 100)}%` }}
                ></div>
              </div>
            </div>

            {/* Vitamin C */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-800">Vitamin C</span>
                <span className="text-amber-700">{todayTotals.vitamin_c.toFixed(1)}mg / 80.0mg</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full"
                  style={{ width: `${Math.min(100, (todayTotals.vitamin_c / 80) * 100)}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* CHATBOT USING GEMINI INTELLIGENCE (User Request #6) */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-orange-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  Gemini Nutrition & Cost Analysis Chatbot
                  <span className="text-[10px] font-bold bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full uppercase">
                    AI Coach
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Discuss your calorie trends, macro balance, and cost spend with Gemini intelligence.
                </p>
              </div>
            </div>
          </div>

          {/* Quick starter question chips */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5 text-orange-500" />
              Ask Coach:
            </span>
            {[
              'Analyze my calorie vs target consistency this week',
              'Am I spending too much on canteen add-ons?',
              'How can I boost my protein without high fat?',
              'What should I eat tomorrow to hit my targets?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSendChatMessage(q)}
                className="text-[11px] font-semibold bg-slate-50 hover:bg-orange-50 hover:text-orange-700 text-slate-600 px-3 py-1.5 rounded-xl border border-slate-200 transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Messages Log */}
          <div className="max-h-80 overflow-y-auto space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 text-xs ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 text-xs font-bold shadow-xs">
                    AI
                  </div>
                )}
                <div
                  className={`p-3.5 rounded-2xl max-w-[85%] whitespace-pre-line leading-relaxed shadow-2xs ${
                    msg.role === 'user'
                      ? 'bg-orange-500 text-white rounded-tr-none'
                      : 'bg-white text-slate-800 border border-slate-200/80 rounded-tl-none'
                  }`}
                >
                  <p>{msg.text}</p>
                  <span
                    className={`block text-[9px] mt-1.5 ${
                      msg.role === 'user' ? 'text-orange-200 text-right' : 'text-slate-400'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
                {msg.role === 'user' && (
                  <div className="w-7 h-7 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0 text-xs font-bold shadow-xs">
                    {userProfile.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            ))}

            {isChatLoading && (
              <div className="flex gap-2 items-center text-xs text-slate-500 p-2">
                <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                <span>Gemini is analyzing your meal logs and cost data...</span>
              </div>
            )}
          </div>

          {/* Chat Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChatMessage();
            }}
            className="flex items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about your nutritional insights, what to do, and what not to do..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            />
            <button
              type="submit"
              disabled={isChatLoading || !chatInput.trim()}
              className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>

      {/* Meal History Log Table */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Meal History Log</h2>
            <p className="text-xs text-slate-500">Detailed records of actual food consumed</p>
          </div>
          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-xl">
            {filteredMeals.length} Records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Meal</th>
                <th className="py-3 px-3">Mess Base</th>
                <th className="py-3 px-3">Add-ons</th>
                <th className="py-3 px-3">Calories</th>
                <th className="py-3 px-3">Protein</th>
                <th className="py-3 px-3">Carbs</th>
                <th className="py-3 px-3">Fat</th>
                <th className="py-3 px-3">Cost</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMeals.map((meal) => {
                const addons = meal.foods.filter((f) => f.store !== 'Mess');
                const addonSummary =
                  addons.length > 0
                    ? addons.map((a) => `${a.name} (${a.portion}x)`).join(', ')
                    : 'None';

                return (
                  <tr key={meal.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                      {meal.date}
                    </td>
                    <td className="py-3.5 px-3 font-bold text-slate-900">{meal.meal_category}</td>
                    <td className="py-3.5 px-3 text-slate-800">{meal.mess_base_name}</td>
                    <td className="py-3.5 px-3 text-slate-600 max-w-[160px] truncate" title={addonSummary}>
                      {addonSummary}
                    </td>
                    <td className="py-3.5 px-3 font-bold text-slate-900">{meal.total_calories.toFixed(1)}</td>
                    <td className="py-3.5 px-3 font-semibold text-emerald-700">{meal.total_protein.toFixed(1)}g</td>
                    <td className="py-3.5 px-3 text-slate-600">{meal.total_carbs.toFixed(1)}g</td>
                    <td className="py-3.5 px-3 text-slate-600">{meal.total_fat.toFixed(1)}g</td>
                    <td className="py-3.5 px-3 font-bold text-orange-600">
                      ₹{meal.additional_cost_inr.toFixed(1)}
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Logged
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditMeal(meal.id)}
                          className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit Portions"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(meal.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete Record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl animate-in fade-in">
            <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">Delete Logged Meal?</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              This will remove the entry from your daily totals, remaining nutrient trackers, and history reports.
            </p>
            <div className="flex items-center gap-2 mt-6">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deleteConfirmId)}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white shadow-xs cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
