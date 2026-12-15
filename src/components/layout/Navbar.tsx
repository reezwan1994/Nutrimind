import React, { useState } from 'react';
import {
  Bell,
  Sparkles,
  User as UserIcon,
  LogOut,
  Settings,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import { DailyTargets, FoodItem, LoggedMeal, MessMenuDay, UserProfile } from '../../types/nutrition';
import { AuthUser } from '../../services/storageService';
import { NotificationModal } from './NotificationModal';

interface NavbarProps {
  userProfile: UserProfile;
  authUser: AuthUser | null;
  selectedDate: string;
  onDateChange: (date: string) => void;
  onNavigate: (view: string) => void;
  onLogout: () => void;
  loggedMeals?: LoggedMeal[];
  dailyTargets?: DailyTargets;
  storeItems?: FoodItem[];
  messMenu?: Record<string, MessMenuDay>;
}

export const Navbar: React.FC<NavbarProps> = ({
  userProfile,
  authUser,
  selectedDate,
  onDateChange,
  onNavigate,
  onLogout,
  loggedMeals = [],
  dailyTargets = {
    calories: 2200,
    calories_min: 2000,
    calories_max: 2400,
    protein_g: 105,
    carbs_g: 270,
    fat_g: 65,
    fibre_g: 30,
    micronutrients: {} as any,
  },
  storeItems = [],
  messMenu = {},
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);

  // Compute alert badge based on today's intake
  const todayMeals = loggedMeals.filter((m) => m.date === selectedDate);
  const totalCals = todayMeals.reduce((acc, m) => acc + m.total_calories, 0);
  const hasAlert = totalCals > 0 && (totalCals < dailyTargets.calories_min || totalCals > dailyTargets.calories_max);

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-emerald-100 px-4 sm:px-6 py-3">
        <div className="flex items-center justify-between">
          {/* Left: Mobile Brand / Title */}
          <div className="flex items-center gap-3 md:hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-sm">
              <span className="font-extrabold text-lg">NM</span>
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-lg">NutriMind</span>
              <span className="block text-[10px] text-slate-500 -mt-1">Campus Nutrition</span>
            </div>
          </div>

          {/* Center/Left Desktop: Date Picker */}
          <div className="hidden sm:flex items-center gap-2 bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-xl shadow-2xs">
            <Calendar className="w-4 h-4 text-orange-500" />
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Viewing Day:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
            />
          </div>

          {/* Right: Mode Badge, Notification, User Dropdown */}
          <div className="flex items-center gap-3">
            {/* Student Portal badge */}
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border bg-emerald-50 text-emerald-800 border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Student Portal</span>
            </div>

            {/* Quick AI Advisor trigger */}
            <button
              onClick={() => onNavigate('daily_plan')}
              className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              <span className="hidden sm:inline">AI Advisor</span>
            </button>

            {/* Notification bell */}
            <button
              onClick={() => setIsNotificationModalOpen(true)}
              className="relative p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Nutrition Target Notifications & Suggestions"
            >
              <Bell className="w-5 h-5" />
              <span
                className={`absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full ${
                  hasAlert ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'
                }`}
              ></span>
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            </button>

            {/* User Profile dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full text-white font-bold text-xs flex items-center justify-center shadow-xs bg-slate-900">
                  {authUser?.displayName ? authUser.displayName.charAt(0).toUpperCase() : userProfile.name ? userProfile.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <span className="hidden md:inline text-xs font-bold text-slate-800">
                  {authUser?.displayName?.split(' ')[0] || userProfile.name.split(' ')[0]}
                </span>
              </button>

              {profileDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2"
                  onClick={() => setProfileDropdownOpen(false)}
                >
                  <div className="px-4 py-2 border-b border-slate-100">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-900">{authUser?.displayName || userProfile.name}</p>
                      <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Student
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{authUser?.email || userProfile.email}</p>
                  </div>

                  <button
                    onClick={() => onNavigate('profile')}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-slate-400" />
                    My Profile & Targets
                  </button>
                  <button
                    onClick={() => onNavigate('settings')}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    Settings & Preferences
                  </button>

                  <div className="border-t border-slate-100 mt-1 pt-1">
                    <button
                      onClick={onLogout}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-red-500" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Target Notifications Modal with Gemini Intelligence Suggestions */}
      <NotificationModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
        loggedMeals={loggedMeals}
        selectedDate={selectedDate}
        dailyTargets={dailyTargets}
        userProfile={userProfile}
        storeItems={storeItems}
        messMenu={messMenu}
        onNavigateToDailyPlan={() => {
          setIsNotificationModalOpen(false);
          onNavigate('daily_plan');
        }}
      />
    </>
  );
};
