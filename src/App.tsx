import React, { useState, useEffect, useMemo } from 'react';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { AuthView } from './components/auth/AuthView';
import { OnboardingView } from './components/onboarding/OnboardingView';
import { DashboardView } from './components/dashboard/DashboardView';
import { MealBuilderView } from './components/dailyplan/MealBuilderView';
import { MealHistoryView } from './components/history/MealHistoryView';
import { UploadMenuView } from './components/upload/UploadMenuView';
import { ProfileView } from './components/profile/ProfileView';
import { SettingsView } from './components/settings/SettingsView';
import {
  FoodItem,
  FoodMappingItem,
  LoggedMeal,
  MessMenuDay,
  UserProfile,
} from './types/nutrition';
import {
  getActiveAuthUser,
  getSavedFoodMappings,
  getSavedLoggedMeals,
  getSavedMessMenu,
  getSavedStoreItems,
  getSavedUserProfile,
  saveFoodMappings,
  saveLoggedMeals,
  saveMessMenu,
  saveStoreItems,
  saveUserProfile,
  setActiveAuthUser,
  subscribeToStorage,
  AuthUser,
} from './services/storageService';
import { calculateDailyTargets } from './utils/nutritionCalculator';

export default function App() {
  // Persistence state
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getActiveAuthUser());
  const [userProfile, setUserProfile] = useState<UserProfile>(() => getSavedUserProfile());
  const [messMenu, setMessMenu] = useState<Record<string, MessMenuDay>>(() => getSavedMessMenu());
  const [storeItems, setStoreItems] = useState<FoodItem[]>(() => getSavedStoreItems());
  const [loggedMeals, setLoggedMeals] = useState<LoggedMeal[]>(() => getSavedLoggedMeals());
  const [foodMappings, setFoodMappings] = useState<FoodMappingItem[]>(() =>
    getSavedFoodMappings()
  );

  // Active navigation view
  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [viewParams, setViewParams] = useState<any>({});

  // Active campus date (defaults to 2026-10-16 for rich demo timeline or user selection)
  const [selectedDate, setSelectedDate] = useState<string>('2026-10-16');

  // Storage subscriber for instantaneous reactivity
  useEffect(() => {
    const unsubscribe = subscribeToStorage(() => {
      setAuthUser(getActiveAuthUser());
      setUserProfile(getSavedUserProfile());
      setMessMenu(getSavedMessMenu());
      setStoreItems(getSavedStoreItems());
      setLoggedMeals(getSavedLoggedMeals());
      setFoodMappings(getSavedFoodMappings());
    });
    return unsubscribe;
  }, []);

  // Compute calculated nutrition targets from current profile
  const dailyTargets = useMemo(() => {
    return calculateDailyTargets(userProfile);
  }, [userProfile]);

  // Auth success handler - strictly synchronizes the user's entered name across the app
  const handleAuthSuccess = (user: AuthUser, isNewUser?: boolean) => {
    setAuthUser(user);
    const updatedProfile: UserProfile = {
      ...userProfile,
      id: user.uid,
      name: user.displayName.trim(),
      email: user.email.trim(),
      role: 'student',
      onboarding_completed: isNewUser ? false : true,
    };
    setUserProfile(updatedProfile);
    saveUserProfile(updatedProfile);
    setCurrentView('dashboard');
  };

  const handleLogout = () => {
    setActiveAuthUser(null);
    setAuthUser(null);
    setCurrentView('dashboard');
  };

  const handleUpdateProfile = (updated: UserProfile) => {
    setUserProfile(updated);
    saveUserProfile(updated);
    if (authUser && updated.name && authUser.displayName !== updated.name.trim()) {
      const updatedAuth: AuthUser = {
        ...authUser,
        displayName: updated.name.trim(),
        email: updated.email?.trim() || authUser.email,
      };
      setActiveAuthUser(updatedAuth);
      setAuthUser(updatedAuth);
    }
  };

  const handleSaveMeal = (meal: LoggedMeal) => {
    const existingIndex = loggedMeals.findIndex((m) => m.id === meal.id);
    let updated: LoggedMeal[];
    if (existingIndex >= 0) {
      updated = [...loggedMeals];
      updated[existingIndex] = meal;
    } else {
      updated = [meal, ...loggedMeals];
    }
    setLoggedMeals(updated);
    saveLoggedMeals(updated);
  };

  const handleDeleteMeal = (mealId: string) => {
    const updated = loggedMeals.filter((m) => m.id !== mealId);
    setLoggedMeals(updated);
    saveLoggedMeals(updated);
  };

  const handleAddStoreItem = (item: FoodItem) => {
    const updated = [item, ...storeItems.filter((i) => i.id !== item.id)];
    setStoreItems(updated);
    saveStoreItems(updated);
  };

  const handleUpdateStoreItem = (item: FoodItem) => {
    const updated = storeItems.map((i) => (i.id === item.id ? item : i));
    setStoreItems(updated);
    saveStoreItems(updated);
  };

  const handleDeleteStoreItem = (id: string) => {
    const updated = storeItems.filter((i) => i.id !== id);
    setStoreItems(updated);
    saveStoreItems(updated);
  };

  const handleUpdateMessMenu = (newMenu: Record<string, MessMenuDay>) => {
    setMessMenu(newMenu);
    saveMessMenu(newMenu);
  };

  const handleUpdateMappings = (newMappings: FoodMappingItem[]) => {
    setFoodMappings(newMappings);
    saveFoodMappings(newMappings);
  };

  const handleNavigate = (view: string, extra?: any) => {
    setCurrentView(view);
    setViewParams(extra || {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // If not authenticated, render Login/Sign Up view
  if (!authUser) {
    return <AuthView onAuthSuccess={handleAuthSuccess} />;
  }

  // If student user has not completed onboarding, show onboarding
  if (!userProfile.onboarding_completed) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-100 via-green-100 to-teal-100 py-8">
        <OnboardingView
          initialProfile={userProfile}
          onComplete={(updated) => {
            handleUpdateProfile(updated);
            setCurrentView('dashboard');
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-100 via-green-100 to-teal-100 flex text-slate-900 font-sans antialiased">
      {/* Desktop Sidebar Navigation */}
      <div className="hidden md:block">
        <Sidebar
          currentView={currentView}
          onNavigate={handleNavigate}
          authUser={authUser}
        />
      </div>

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          userProfile={userProfile}
          authUser={authUser}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
          loggedMeals={loggedMeals}
          dailyTargets={dailyTargets}
          storeItems={storeItems}
          messMenu={messMenu}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 md:pb-12">

          {currentView === 'dashboard' && (
            <DashboardView
              userProfile={userProfile}
              dailyTargets={dailyTargets}
              messMenu={messMenu}
              loggedMeals={loggedMeals}
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'daily_plan' && (
            <MealBuilderView
              userProfile={userProfile}
              dailyTargets={dailyTargets}
              messMenu={messMenu}
              storeItems={storeItems}
              loggedMeals={loggedMeals}
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              onSaveMeal={handleSaveMeal}
              initialCategory={viewParams.mealCategory || 'Dinner'}
              initialEditMealId={viewParams.editMealId}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'history' && (
            <MealHistoryView
              userProfile={userProfile}
              dailyTargets={dailyTargets}
              loggedMeals={loggedMeals}
              storeItems={storeItems}
              selectedDate={selectedDate}
              onEditMeal={(id) => handleNavigate('daily_plan', { editMealId: id })}
              onDeleteMeal={handleDeleteMeal}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'upload_menu' && (
            <UploadMenuView
              messMenu={messMenu}
              storeItems={storeItems}
              foodMappings={foodMappings}
              onUpdateMessMenu={handleUpdateMessMenu}
              onAddStoreItem={handleAddStoreItem}
              onUpdateStoreItem={handleUpdateStoreItem}
              onDeleteStoreItem={handleDeleteStoreItem}
              onUpdateMappings={handleUpdateMappings}
            />
          )}

          {currentView === 'profile' && (
            <ProfileView
              userProfile={userProfile}
              dailyTargets={dailyTargets}
              onUpdateProfile={handleUpdateProfile}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'settings' && (
            <SettingsView
              userProfile={userProfile}
              dailyTargets={dailyTargets}
              messMenu={messMenu}
              authUser={authUser}
              onUpdateProfile={handleUpdateProfile}
              onNavigate={handleNavigate}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around text-[10px] font-bold">
          {[
            { id: 'dashboard', label: 'Home', icon: '🏠' },
            { id: 'daily_plan', label: 'Daily Plan', icon: '🍽️' },
            { id: 'history', label: 'History', icon: '📊' },
            { id: 'upload_menu', label: 'Upload', icon: '☁️' },
            { id: 'profile', label: 'Profile', icon: '👤' },
          ].map((tab) => {
            const isActive = currentView === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleNavigate(tab.id)}
                className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition-colors cursor-pointer ${
                  isActive ? 'text-emerald-600 font-extrabold' : 'text-slate-500'
                }`}
              >
                <span className="text-base">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
