import React from 'react';
import {
  Home,
  User,
  CalendarDays,
  History,
  UploadCloud,
  Settings,
  Sparkles,
  Leaf,
  GraduationCap,
} from 'lucide-react';
import { AuthUser } from '../../services/storageService';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  authUser?: AuthUser | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onNavigate,
  authUser,
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Home', icon: Home },
    { id: 'daily_plan', label: 'Daily Plan', icon: CalendarDays },
    { id: 'history', label: 'Meal History', icon: History },
    { id: 'upload_menu', label: 'Upload Menu & Data', icon: UploadCloud },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-white border-r border-emerald-100/90 flex flex-col shrink-0 min-h-screen">
      {/* Brand Header */}
      <div className="p-6 pb-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-amber-500 flex items-center justify-center text-white shadow-md shadow-emerald-600/20">
          <Leaf className="w-5 h-5 fill-white/90" />
        </div>
        <div>
          <h1 className="font-extrabold text-xl text-slate-900 tracking-tight flex items-center gap-1">
            NutriMind
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          </h1>
          <p className="text-[11px] font-medium text-slate-400">
            Better food choices.
          </p>
        </div>
      </div>

      {/* Student Identity Banner */}
      <div className="mx-4 mb-3 p-2.5 rounded-xl border bg-emerald-50/80 border-emerald-200/80 text-emerald-950 flex items-center justify-between text-xs font-bold transition-all shadow-2xs">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <span className="block text-[11px] leading-tight font-black uppercase tracking-wider text-emerald-800">
              Student Portal
            </span>
            <span className="block text-[10px] text-slate-500 font-semibold truncate max-w-[150px]">
              {authUser?.displayName || 'Campus Student'}
            </span>
          </div>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 px-3 py-2 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon
                className={`w-5 h-5 transition-colors ${
                  isActive ? 'text-emerald-600' : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Action Card */}
      <div className="p-4 m-3 rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50 border border-emerald-100/80">
        <div className="flex items-center gap-2 mb-1.5">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-bold text-slate-900">
            AI Campus Grounding
          </span>
        </div>
        <p className="text-[11px] text-slate-600 leading-relaxed mb-3">
          Portion targets grounded in ICMR-NIN nutrition data and campus daily mess schedules.
        </p>
        <button
          onClick={() => onNavigate('daily_plan')}
          className="w-full text-center text-xs font-bold text-white py-2 rounded-xl transition-colors shadow-xs cursor-pointer bg-emerald-600 hover:bg-emerald-700"
        >
          Plan Next Meal
        </button>
      </div>
    </aside>
  );
};
