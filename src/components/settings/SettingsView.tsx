import React, { useState } from 'react';
import {
  Database,
  RefreshCw,
  FileDown,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { DailyTargets, MessMenuDay, UserProfile } from '../../types/nutrition';
import {
  AuthUser,
  resetCatalogData,
} from '../../services/storageService';
import { downloadMealPlanPdf } from '../../utils/pdfExport';

interface SettingsViewProps {
  userProfile: UserProfile;
  dailyTargets: DailyTargets;
  messMenu: Record<string, MessMenuDay>;
  authUser: AuthUser | null;
  onUpdateProfile: (updated: UserProfile) => void;
  onNavigate: (view: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userProfile,
  dailyTargets,
  messMenu,
  authUser,
  onUpdateProfile,
}) => {
  const [customCal, setCustomCal] = useState<number>(
    userProfile.custom_calorie_target || dailyTargets.calories
  );
  const [customProt, setCustomProt] = useState<number>(
    userProfile.custom_protein_target || dailyTargets.protein_g
  );
  const [customCarbs, setCustomCarbs] = useState<number>(
    userProfile.custom_carbs_target || dailyTargets.carbs_g
  );
  const [customFat, setCustomFat] = useState<number>(
    userProfile.custom_fat_target || dailyTargets.fat_g
  );
  const [savedTargetsMsg, setSavedTargetsMsg] = useState(false);
  const [catalogResetMsg, setCatalogResetMsg] = useState(false);

  const handleSaveCustomTargets = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...userProfile,
      custom_calorie_target: Number(customCal),
      custom_protein_target: Number(customProt),
      custom_carbs_target: Number(customCarbs),
      custom_fat_target: Number(customFat),
      updated_at: new Date().toISOString(),
    });
    setSavedTargetsMsg(true);
    setTimeout(() => setSavedTargetsMsg(false), 2000);
  };

  const handleResetToMifflinStJeor = () => {
    const updated = { ...userProfile };
    delete updated.custom_calorie_target;
    delete updated.custom_protein_target;
    delete updated.custom_carbs_target;
    delete updated.custom_fat_target;
    onUpdateProfile(updated);
    setSavedTargetsMsg(true);
    setTimeout(() => setSavedTargetsMsg(false), 2000);
  };

  const handleResetCatalog = () => {
    resetCatalogData();
    setCatalogResetMsg(true);
    setTimeout(() => setCatalogResetMsg(false), 2500);
  };

  const handleDownloadPlanPdf = () => {
    const todayMenu = messMenu['Wednesday'] || Object.values(messMenu)[0];
    downloadMealPlanPdf('Wednesday', todayMenu, userProfile, dailyTargets);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Application Settings & Services
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage nutrition target overrides, connected account persistence, and PDF reports.
        </p>
      </div>

      {/* Target Overrides Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          Nutrition Target Manual Overrides
        </h2>
        <p className="text-xs text-slate-500">
          Optionally override the Mifflin–St Jeor calculated targets with your personal coach or dietitian estimates.
        </p>

        <form onSubmit={handleSaveCustomTargets} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Daily Calories (kcal)
              </label>
              <input
                type="number"
                min="1000"
                max="5000"
                value={customCal}
                onChange={(e) => setCustomCal(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Protein Target (g)
              </label>
              <input
                type="number"
                min="20"
                max="300"
                value={customProt}
                onChange={(e) => setCustomProt(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Carbohydrate Target (g)
              </label>
              <input
                type="number"
                min="20"
                max="600"
                value={customCarbs}
                onChange={(e) => setCustomCarbs(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Fat Target (g)
              </label>
              <input
                type="number"
                min="10"
                max="250"
                value={customFat}
                onChange={(e) => setCustomFat(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1 flex-wrap">
            <button
              type="submit"
              className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition-colors shadow-xs cursor-pointer"
            >
              Update Nutrition Targets
            </button>

            <button
              type="button"
              onClick={handleResetToMifflinStJeor}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-4 py-2.5 rounded-xl text-xs transition-colors border border-slate-200 cursor-pointer"
            >
              Reset to Mifflin–St Jeor Defaults
            </button>

            {savedTargetsMsg && (
              <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                <Check className="w-4 h-4" /> Targets Saved!
              </span>
            )}
          </div>
        </form>
      </div>

      {/* Connected Account & Cloud Sync Info (no manual credential entry UI) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-2xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Account & Cloud Persistence
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            {authUser?.authProvider === 'google'
              ? 'Gmail & Cloud Firestore Connected'
              : 'Verified Student Account Session'}
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {authUser?.authProvider === 'google'
            ? `Signed in via Google (${authUser.email}). Your student profile, nutrition targets, meals, and hydration logs sync securely with Cloud Firestore.`
            : `Signed in as ${authUser?.email || userProfile.email}. Your account credentials and nutrition profile are securely persisted on the NutriMind server.`}
        </p>
      </div>

      {/* Reports & Catalog Controls */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          PDF Downloads & Mess Catalog Controls
        </h2>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleDownloadPlanPdf}
            className="flex items-center gap-2 bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-orange-600" />
            <span>Download Today&apos;s Meal Plan PDF</span>
          </button>

          <button
            type="button"
            onClick={handleResetCatalog}
            className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-slate-500" />
            <span>Restore Default Mess & Canteen Catalog</span>
          </button>

          {catalogResetMsg && (
            <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
              <Check className="w-4 h-4" /> Catalog Restored!
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
