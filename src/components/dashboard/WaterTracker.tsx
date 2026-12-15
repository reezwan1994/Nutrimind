import React, { useState, useEffect } from 'react';
import { Droplets, Plus, Minus, CheckCircle, Sparkles, Trophy } from 'lucide-react';
import { getWaterGlassesForDate, setWaterGlassesForDate, subscribeToStorage } from '../../services/storageService';

interface WaterTrackerProps {
  selectedDate: string;
  targetGlasses?: number;
}

export const WaterTracker: React.FC<WaterTrackerProps> = ({
  selectedDate,
  targetGlasses = 8,
}) => {
  const [glasses, setGlasses] = useState<number>(0);

  useEffect(() => {
    setGlasses(getWaterGlassesForDate(selectedDate));
    const unsubscribe = subscribeToStorage(() => {
      setGlasses(getWaterGlassesForDate(selectedDate));
    });
    return () => unsubscribe();
  }, [selectedDate]);

  const updateGlasses = (newCount: number) => {
    const val = Math.max(0, newCount);
    setGlasses(val);
    setWaterGlassesForDate(selectedDate, val);
  };

  const percentage = Math.min(100, Math.round((glasses / targetGlasses) * 100));
  const volumeMl = glasses * 250;
  const targetMl = targetGlasses * 250;
  const isGoalReached = glasses >= targetGlasses;

  return (
    <div className="bg-white rounded-3xl p-6 border border-cyan-100 shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-100 text-cyan-600 flex items-center justify-center shadow-xs">
            <Droplets className="w-5 h-5 animate-bounce" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                Daily Water Tracker
              </h3>
              {isGoalReached && (
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> Target Reached!
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Track glasses of water (250 ml/glass) for optimal digestion & workout hydration.
            </p>
          </div>
        </div>

        {/* Counter & Controls */}
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="flex items-center bg-cyan-50 border border-cyan-200/80 rounded-2xl p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => updateGlasses(glasses - 1)}
              disabled={glasses <= 0}
              className="w-8 h-8 rounded-xl bg-white disabled:opacity-30 text-cyan-800 font-bold flex items-center justify-center hover:bg-cyan-100 transition-colors shadow-2xs cursor-pointer"
              title="Remove 1 glass"
            >
              <Minus className="w-4 h-4" />
            </button>
            <div className="px-3 text-center min-w-[3.5rem]">
              <span className="text-base font-black text-slate-900">{glasses}</span>
              <span className="text-xs font-semibold text-slate-400">/{targetGlasses}</span>
            </div>
            <button
              type="button"
              onClick={() => updateGlasses(glasses + 1)}
              className="w-8 h-8 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-white font-bold flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
              title="Add 1 glass (+250ml)"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => updateGlasses(glasses + 2)}
            className="hidden sm:flex text-xs font-bold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 px-3 py-2 rounded-xl transition-colors cursor-pointer"
          >
            +2 Glasses (500ml)
          </button>
        </div>
      </div>

      {/* Visual Glass Meter */}
      <div className="space-y-2">
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {Array.from({ length: targetGlasses }).map((_, idx) => {
            const filled = idx < glasses;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => updateGlasses(idx + 1)}
                className={`py-3 px-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  filled
                    ? 'bg-gradient-to-t from-cyan-500 to-sky-400 border-cyan-400 text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-cyan-300'
                }`}
                title={`Glass ${idx + 1} (250ml)`}
              >
                <Droplets className={`w-4 h-4 ${filled ? 'fill-white' : 'stroke-slate-300'}`} />
                <span className="text-[10px] font-bold">
                  {idx + 1}
                </span>
              </button>
            );
          })}
        </div>

        {/* Progress bar and milestone */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>
            Hydration: <strong className="text-slate-800">{volumeMl} ml</strong> logged of {targetMl} ml goal ({percentage}%)
          </span>
          <span className="font-semibold text-cyan-700">
            {glasses === 0
              ? 'Start your day with 1 glass!'
              : glasses < 4
              ? 'Keep sipping throughout campus lectures!'
              : isGoalReached
              ? 'Excellent! Optimal hydration achieved.'
              : `${targetGlasses - glasses} more glasses to hit target.`}
          </span>
        </div>
      </div>
    </div>
  );
};
