import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { AuthView, AuthSuccessMeta } from './components/auth/AuthView';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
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
  saveWaterLogs,
  setActiveAuthUser,
  subscribeToStorage,
  AuthUser,
} from './services/storageService';
import {
  deleteLoggedMealFromFirestore,
  loadLoggedMealsFromFirestore,
  loadUserProfileFromFirestore,
  loadWaterLogsFromFirestore,
  saveLoggedMealToFirestore,
  saveUserProfileToFirestore,
} from './services/firestoreSyncService';
import { calculateDailyTargets } from './utils/nutritionCalculator';
import { DEFAULT_USER_PROFILE } from './data/mockData';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const bearerTokenRef = useRef<string | null>(null);

  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getActiveAuthUser());
  const [userProfile, setUserProfile] = useState<UserProfile>(() => getSavedUserProfile());
  const [messMenu, setMessMenu] = useState<Record<string, MessMenuDay>>(() => getSavedMessMenu());
  const [storeItems, setStoreItems] = useState<FoodItem[]>(() => getSavedStoreItems());
  const [loggedMeals, setLoggedMeals] = useState<LoggedMeal[]>(() => getSavedLoggedMeals());
  const [foodMappings, setFoodMappings] = useState<FoodMappingItem[]>(() =>
    getSavedFoodMappings()
  );

  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [viewParams, setViewParams] = useState<any>({});
  const [selectedDate, setSelectedDate] = useState<string>('2026-10-16');

  if (fatalError) {
    throw fatalError;
  }

  // Storage subscriber for instantaneous local reactivity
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

  // Auth Readiness Gate: sync Firebase Google Auth + Express session cookie
  useEffect(() => {
    let mounted = true;
    let firstFirebaseEvent = true;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!mounted) return;

      if (fbUser) {
        try {
          const email = fbUser.email?.trim() || '';
          const fallbackName =
            fbUser.displayName?.trim() || (email ? email.split('@')[0] : 'Campus Student');

          const nextAuth: AuthUser = {
            uid: fbUser.uid,
            email,
            displayName: fallbackName,
            role: 'student',
            authProvider: 'google',
          };

          const existingCloudProfile = await loadUserProfileFromFirestore(fbUser.uid);
          if (!mounted) return;

          if (existingCloudProfile) {
            const resolvedName = existingCloudProfile.name?.trim() || fallbackName;
            const syncedAuth: AuthUser = { ...nextAuth, displayName: resolvedName };
            setActiveAuthUser(syncedAuth);
            setAuthUser(syncedAuth);
            const normalizedProfile: UserProfile = {
              ...existingCloudProfile,
              id: fbUser.uid,
              name: resolvedName,
              email: existingCloudProfile.email || email,
              role: 'student',
            };
            saveUserProfile(normalizedProfile);
            setUserProfile(normalizedProfile);

            const [cloudMeals, cloudWaterLogs] = await Promise.all([
              loadLoggedMealsFromFirestore(fbUser.uid),
              loadWaterLogsFromFirestore(fbUser.uid),
            ]);
            if (!mounted) return;
            saveLoggedMeals(cloudMeals);
            setLoggedMeals(cloudMeals);
            if (cloudWaterLogs.length > 0) {
              saveWaterLogs(cloudWaterLogs);
            }
          } else {
            const now = new Date().toISOString();
            const initialProfile: UserProfile = {
              ...DEFAULT_USER_PROFILE,
              id: fbUser.uid,
              name: fallbackName,
              email,
              role: 'student',
              onboarding_completed: false,
              created_at: now,
              updated_at: now,
            };
            setActiveAuthUser(nextAuth);
            setAuthUser(nextAuth);
            saveUserProfile(initialProfile);
            setUserProfile(initialProfile);
            await saveUserProfileToFirestore(fbUser.uid, initialProfile);
          }
        } catch (err) {
          if (mounted) {
            setFatalError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          if (mounted) setAuthReady(true);
        }
        return;
      }

      // No Firebase user: check server session cookie on initial mount
      if (firstFirebaseEvent) {
        firstFirebaseEvent = false;
        try {
          const res = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'include',
          });
          if (res.ok) {
            const data = await res.json();
            if (mounted && data?.success && data?.user) {
              if (data.token) {
                bearerTokenRef.current = data.token;
              }
              const srvUser: AuthUser = {
                uid: data.user.uid,
                email: data.user.email,
                displayName: data.user.displayName,
                role: 'student',
                studentRollNo: data.user.studentRollNo,
                authProvider: 'password',
              };
              setActiveAuthUser(srvUser);
              setAuthUser(srvUser);
              const mergedProfile: UserProfile = {
                ...DEFAULT_USER_PROFILE,
                ...(data.user.profile || {}),
                id: srvUser.uid,
                name: srvUser.displayName,
                email: srvUser.email,
                role: 'student',
              };
              saveUserProfile(mergedProfile);
              setUserProfile(mergedProfile);
              if (mounted) setAuthReady(true);
              return;
            }
          }
        } catch {
          // ignore network errors during boot check
        }

        // Not authenticated via Firebase or server cookie
        if (mounted) {
          setActiveAuthUser(null);
          setAuthUser(null);
          setAuthReady(true);
        }
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const dailyTargets = useMemo(() => {
    return calculateDailyTargets(userProfile);
  }, [userProfile]);

  const handleAuthSuccess = (user: AuthUser, meta?: AuthSuccessMeta) => {
    if (meta?.bearerToken) {
      bearerTokenRef.current = meta.bearerToken;
    }

    setAuthUser(user);
    if (user.authProvider === 'password') {
      const mergedProfile: UserProfile = {
        ...DEFAULT_USER_PROFILE,
        ...(meta?.serverProfile || {}),
        id: user.uid,
        name: user.displayName.trim(),
        email: user.email.trim(),
        role: 'student',
        onboarding_completed: meta?.isNewUser
          ? false
          : Boolean(meta?.serverProfile?.onboarding_completed),
      };
      setUserProfile(mergedProfile);
      saveUserProfile(mergedProfile);
    }
    setCurrentView('dashboard');
  };

  const handleLogout = async () => {
    bearerTokenRef.current = null;
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'include',
      });
    } catch {
      // ignore
    }
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // ignore
    }
    setActiveAuthUser(null);
    setAuthUser(null);
    setCurrentView('dashboard');
  };

  const handleUpdateProfile = async (updated: UserProfile) => {
    const cleanName = updated.name?.trim() || authUser?.displayName || 'Student';
    const cleanProfile: UserProfile = {
      ...updated,
      name: cleanName,
      email: updated.email?.trim() || authUser?.email || '',
      role: 'student',
    };

    setUserProfile(cleanProfile);
    saveUserProfile(cleanProfile);

    if (authUser && authUser.displayName !== cleanName) {
      const updatedAuth: AuthUser = {
        ...authUser,
        displayName: cleanName,
        email: cleanProfile.email || authUser.email,
      };
      setActiveAuthUser(updatedAuth);
      setAuthUser(updatedAuth);
    }

    // Persist to Firestore when signed in via Google/Firebase
    if (auth.currentUser) {
      try {
        await saveUserProfileToFirestore(
          auth.currentUser.uid,
          cleanProfile,
          authUser?.studentRollNo
        );
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    } else if (authUser?.authProvider === 'password') {
      // Persist to backend user store for email/password students
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        };
        if (bearerTokenRef.current) {
          headers.Authorization = `Bearer ${bearerTokenRef.current}`;
        }
        await fetch('/api/auth/profile', {
          method: 'PUT',
          headers,
          credentials: 'include',
          body: JSON.stringify({ profile: cleanProfile }),
        });
      } catch (err) {
        console.error('Failed saving profile to server:', err);
      }
    }
  };

  const handleSaveMeal = async (meal: LoggedMeal) => {
    const scopedMeal: LoggedMeal = {
      ...meal,
      user_id: authUser?.uid || meal.user_id,
    };
    const existingIndex = loggedMeals.findIndex((m) => m.id === scopedMeal.id);
    let updated: LoggedMeal[];
    if (existingIndex >= 0) {
      updated = [...loggedMeals];
      updated[existingIndex] = scopedMeal;
    } else {
      updated = [scopedMeal, ...loggedMeals];
    }
    setLoggedMeals(updated);
    saveLoggedMeals(updated);

    if (auth.currentUser) {
      try {
        await saveLoggedMealToFirestore(auth.currentUser.uid, scopedMeal);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const handleDeleteMeal = async (mealId: string) => {
    const updated = loggedMeals.filter((m) => m.id !== mealId);
    setLoggedMeals(updated);
    saveLoggedMeals(updated);

    if (auth.currentUser) {
      try {
        await deleteLoggedMealFromFirestore(auth.currentUser.uid, mealId);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    }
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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-100 via-green-100 to-teal-100 flex items-center justify-center">
        <div className="bg-white/90 px-6 py-4 rounded-2xl shadow-md border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
          Loading NutriMind...
        </div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthView onAuthSuccess={handleAuthSuccess} />;
  }

  if (!userProfile.onboarding_completed) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-100 via-green-100 to-teal-100 py-8">
        <OnboardingView
          initialProfile={userProfile}
          onComplete={async (updated) => {
            await handleUpdateProfile(updated);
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
