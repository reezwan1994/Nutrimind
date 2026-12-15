import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { LoggedMeal, UserProfile } from '../types/nutrition';
import type { WaterLogItem } from './storageService';

const sanitizeId = (raw: string): string =>
  (raw || 'item').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

const clampStr = (val: string | undefined, max: number, fallback = ''): string => {
  const s = (val ?? fallback).trim();
  return s.length > max ? s.slice(0, max) : s;
};

const clampStrArray = (arr: string[] | undefined, maxItems: number): string[] =>
  (Array.isArray(arr) ? arr : [])
    .map((x) => clampStr(String(x), 100))
    .filter(Boolean)
    .slice(0, maxItems);

const clampNum = (val: number | undefined, min: number, max: number, fallback: number): number => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export async function loadUserProfileFromFirestore(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: data.uid || uid,
      name: data.name || '',
      email: data.email || '',
      role: 'student',
      age: Number(data.age) || 22,
      sex: data.sex || 'prefer_not_to_say',
      height_cm: Number(data.height_cm) || 170,
      weight_kg: Number(data.weight_kg) || 68,
      activity_level: data.activity_level || 'moderately_active',
      goal: data.goal || 'Balanced healthy eating',
      diet_preference: data.diet_preference || 'vegetarian',
      allergies: Array.isArray(data.allergies) ? data.allergies : [],
      custom_allergies: Array.isArray(data.custom_allergies) ? data.custom_allergies : [],
      food_likes: Array.isArray(data.food_likes) ? data.food_likes : [],
      food_dislikes: Array.isArray(data.food_dislikes) ? data.food_dislikes : [],
      budget_per_addon_inr: Number(data.budget_per_addon_inr ?? 30),
      ...(typeof data.custom_calorie_target === 'number'
        ? { custom_calorie_target: data.custom_calorie_target }
        : {}),
      ...(typeof data.custom_protein_target === 'number'
        ? { custom_protein_target: data.custom_protein_target }
        : {}),
      ...(typeof data.custom_carbs_target === 'number'
        ? { custom_carbs_target: data.custom_carbs_target }
        : {}),
      ...(typeof data.custom_fat_target === 'number'
        ? { custom_fat_target: data.custom_fat_target }
        : {}),
      ...(typeof data.water_intake_target_glasses === 'number'
        ? { water_intake_target_glasses: data.water_intake_target_glasses }
        : {}),
      onboarding_completed: Boolean(data.onboarding_completed),
      created_at:
        data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      updated_at:
        data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfileToFirestore(
  uid: string,
  profile: UserProfile,
  studentRollNo?: string
): Promise<void> {
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);

  try {
    const existingSnap = await getDoc(docRef);
    const validSex = ['male', 'female', 'prefer_not_to_say'].includes(profile.sex)
      ? profile.sex
      : 'prefer_not_to_say';
    const validActivity = [
      'sedentary',
      'lightly_active',
      'moderately_active',
      'very_active',
    ].includes(profile.activity_level)
      ? profile.activity_level
      : 'moderately_active';
    const validDiet = ['vegetarian', 'non_vegetarian', 'eggetarian'].includes(
      profile.diet_preference
    )
      ? profile.diet_preference
      : 'vegetarian';

    const basePayload: Record<string, any> = {
      uid,
      name: clampStr(profile.name, 120, 'Student'),
      email: clampStr(profile.email, 254, 'student@campus.edu'),
      role: 'student',
      age: clampNum(profile.age, 13, 100, 22),
      sex: validSex,
      height_cm: clampNum(profile.height_cm, 80, 260, 170),
      weight_kg: clampNum(profile.weight_kg, 25, 300, 68),
      activity_level: validActivity,
      goal: clampStr(profile.goal, 300, 'Balanced healthy eating'),
      diet_preference: validDiet,
      allergies: clampStrArray(profile.allergies, 20),
      custom_allergies: clampStrArray(profile.custom_allergies, 20),
      food_likes: clampStrArray(profile.food_likes, 30),
      food_dislikes: clampStrArray(profile.food_dislikes, 30),
      budget_per_addon_inr: clampNum(profile.budget_per_addon_inr, 0, 5000, 30),
      onboarding_completed: Boolean(profile.onboarding_completed),
      updatedAt: serverTimestamp(),
    };

    if (studentRollNo && studentRollNo.trim()) {
      basePayload.studentRollNo = clampStr(studentRollNo, 40);
    }

    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        ...basePayload,
        ...(profile.custom_calorie_target !== undefined
          ? { custom_calorie_target: clampNum(profile.custom_calorie_target, 500, 10000, 2000) }
          : {}),
        ...(profile.custom_protein_target !== undefined
          ? { custom_protein_target: clampNum(profile.custom_protein_target, 10, 500, 100) }
          : {}),
        ...(profile.custom_carbs_target !== undefined
          ? { custom_carbs_target: clampNum(profile.custom_carbs_target, 0, 1500, 250) }
          : {}),
        ...(profile.custom_fat_target !== undefined
          ? { custom_fat_target: clampNum(profile.custom_fat_target, 0, 500, 65) }
          : {}),
        ...(profile.water_intake_target_glasses !== undefined
          ? {
              water_intake_target_glasses: clampNum(
                profile.water_intake_target_glasses,
                1,
                40,
                10
              ),
            }
          : {}),
        createdAt: serverTimestamp(),
      });
      return;
    }

    const existing = existingSnap.data();

    // Update profile fields (Action 1) if any profile field changed
    const profileUpdate: Record<string, any> = {
      name: basePayload.name,
      email: basePayload.email,
      age: basePayload.age,
      sex: basePayload.sex,
      height_cm: basePayload.height_cm,
      weight_kg: basePayload.weight_kg,
      activity_level: basePayload.activity_level,
      goal: basePayload.goal,
      diet_preference: basePayload.diet_preference,
      allergies: basePayload.allergies,
      custom_allergies: basePayload.custom_allergies,
      food_likes: basePayload.food_likes,
      food_dislikes: basePayload.food_dislikes,
      budget_per_addon_inr: basePayload.budget_per_addon_inr,
      onboarding_completed: basePayload.onboarding_completed,
      updatedAt: serverTimestamp(),
    };
    if (basePayload.studentRollNo) {
      profileUpdate.studentRollNo = basePayload.studentRollNo;
    }
    await updateDoc(docRef, profileUpdate);

    // Check if custom targets changed or were reset (Action 2)
    const hasTargetChange =
      profile.custom_calorie_target !== existing.custom_calorie_target ||
      profile.custom_protein_target !== existing.custom_protein_target ||
      profile.custom_carbs_target !== existing.custom_carbs_target ||
      profile.custom_fat_target !== existing.custom_fat_target ||
      profile.water_intake_target_glasses !== existing.water_intake_target_glasses;

    if (hasTargetChange) {
      const targetUpdate: Record<string, any> = {
        updatedAt: serverTimestamp(),
        custom_calorie_target:
          profile.custom_calorie_target !== undefined
            ? clampNum(profile.custom_calorie_target, 500, 10000, 2000)
            : deleteField(),
        custom_protein_target:
          profile.custom_protein_target !== undefined
            ? clampNum(profile.custom_protein_target, 10, 500, 100)
            : deleteField(),
        custom_carbs_target:
          profile.custom_carbs_target !== undefined
            ? clampNum(profile.custom_carbs_target, 0, 1500, 250)
            : deleteField(),
        custom_fat_target:
          profile.custom_fat_target !== undefined
            ? clampNum(profile.custom_fat_target, 0, 500, 65)
            : deleteField(),
      };
      if (profile.water_intake_target_glasses !== undefined) {
        targetUpdate.water_intake_target_glasses = clampNum(
          profile.water_intake_target_glasses,
          1,
          40,
          10
        );
      }
      await updateDoc(docRef, targetUpdate);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadLoggedMealsFromFirestore(uid: string): Promise<LoggedMeal[]> {
  const path = `users/${uid}/meals`;
  try {
    const q = query(
      collection(db, 'users', uid, 'meals'),
      where('userId', '==', uid),
      orderBy('date', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id || d.id,
        user_id: data.userId || uid,
        date: data.date,
        meal_category: data.mealCategory,
        mess_base_name: data.messBaseName || '',
        foods: Array.isArray(data.foods) ? data.foods : [],
        total_calories: Number(data.totalCalories) || 0,
        total_protein: Number(data.totalProtein) || 0,
        total_carbs: Number(data.totalCarbs) || 0,
        total_fat: Number(data.totalFat) || 0,
        total_fibre: Number(data.totalFibre) || 0,
        total_micronutrients: {},
        additional_cost_inr: Number(data.additionalCostInr) || 0,
        notes: data.notes,
        created_at:
          data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updated_at:
          data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLoggedMealToFirestore(uid: string, meal: LoggedMeal): Promise<void> {
  const mealId = sanitizeId(meal.id);
  const path = `users/${uid}/meals/${mealId}`;
  const ref = doc(db, 'users', uid, 'meals', mealId);

  try {
    const snap = await getDoc(ref);
    const payload: Record<string, any> = {
      id: mealId,
      userId: uid,
      date: /^\d{4}-\d{2}-\d{2}$/.test(meal.date) ? meal.date : new Date().toISOString().slice(0, 10),
      mealCategory: clampStr(String(meal.meal_category), 50, 'Meal'),
      messBaseName: clampStr(meal.mess_base_name, 150, 'Campus Meal'),
      foods: (Array.isArray(meal.foods) ? meal.foods : []).slice(0, 40),
      totalCalories: clampNum(meal.total_calories, 0, 10000, 0),
      totalProtein: clampNum(meal.total_protein, 0, 1000, 0),
      totalCarbs: clampNum(meal.total_carbs, 0, 2000, 0),
      totalFat: clampNum(meal.total_fat, 0, 1000, 0),
      totalFibre: clampNum(meal.total_fibre, 0, 500, 0),
      additionalCostInr: clampNum(meal.additional_cost_inr, 0, 50000, 0),
      updatedAt: serverTimestamp(),
    };
    if (meal.notes && meal.notes.trim()) {
      payload.notes = clampStr(meal.notes, 500);
    }

    if (snap.exists()) {
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.userId;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLoggedMealFromFirestore(uid: string, mealId: string): Promise<void> {
  const cleanId = sanitizeId(mealId);
  const path = `users/${uid}/meals/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'meals', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadWaterLogsFromFirestore(uid: string): Promise<WaterLogItem[]> {
  const path = `users/${uid}/waterLogs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'waterLogs'),
      where('userId', '==', uid),
      orderBy('date', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id || d.id,
        date: data.date,
        timestamp:
          data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        time: data.time || '12:00 PM',
        amountMl: Number(data.amountMl) || 250,
        glasses: Number(data.glasses) || 1,
        containerType: data.containerType || 'Glass',
        label: data.label || 'Water',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWaterLogToFirestore(uid: string, log: WaterLogItem): Promise<void> {
  const logId = sanitizeId(log.id);
  const path = `users/${uid}/waterLogs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'waterLogs', logId), {
      id: logId,
      userId: uid,
      date: /^\d{4}-\d{2}-\d{2}$/.test(log.date) ? log.date : new Date().toISOString().slice(0, 10),
      time: clampStr(log.time, 20, '12:00 PM'),
      amountMl: clampNum(log.amountMl, 1, 5000, 250),
      glasses: clampNum(log.glasses, 0, 30, 1),
      containerType: ['Glass', 'Bottle', 'Shaker', 'Flask', 'Custom'].includes(log.containerType)
        ? log.containerType
        : 'Glass',
      label: clampStr(log.label, 120, 'Water'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteWaterLogFromFirestore(uid: string, logId: string): Promise<void> {
  const cleanId = sanitizeId(logId);
  const path = `users/${uid}/waterLogs/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'waterLogs', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
