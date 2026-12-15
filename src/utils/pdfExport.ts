import { jsPDF } from 'jspdf';
import { DailyTargets, LoggedMeal, MessMenuDay, UserProfile } from '../types/nutrition';
import { calculateNutrientProgress } from './nutritionCalculator';

/**
 * Downloads a structured "Meal Plan PDF"
 */
export function downloadMealPlanPdf(
  dayName: string,
  menuDay: MessMenuDay,
  userProfile: UserProfile,
  targets: DailyTargets
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(249, 115, 22); // Orange primary #F97316
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('NutriMind — Campus Daily Meal Plan', 14, 18);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Better food choices. A healthier you.', pageWidth - 14, 18, { align: 'right' });

  // Student Info & Daily Target Banner
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  let y = 38;
  doc.text(`Student: ${userProfile.name}`, 14, y);
  doc.text(`Day: ${dayName} (${menuDay.date_str || 'Today'})`, 100, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Goal: ${userProfile.goal.replace('_', ' ').toUpperCase()} | Diet: ${userProfile.diet_preference} | Budget: ₹${userProfile.budget_per_addon_inr}/meal`,
    14,
    y
  );

  y += 6;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, y, pageWidth - 14, y);

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Your Daily Nutrition Targets (Estimated):', 14, y);

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Calories: ${targets.calories} kcal (±200)  |  Protein: ${targets.protein_g}g  |  Carbs: ${targets.carbs_g}g  |  Fat: ${targets.fat_g}g  |  Fibre: ${targets.fibre_g}g`,
    14,
    y
  );

  y += 10;
  doc.setDrawColor(241, 245, 249);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, pageWidth - 28, 140, 3, 3, 'FD');

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Confirmed Campus Mess Menu Schedule', 20, y);

  const categories = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as const;

  categories.forEach((cat) => {
    const meal = menuDay.meals[cat];
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(234, 88, 12);
    doc.text(`• ${cat.toUpperCase()} (${meal?.timings || 'Standard timing'}): ${meal?.name || 'Meal'}`, 20, y);

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);

    if (meal && meal.dishes.length > 0) {
      meal.dishes.forEach((d) => {
        doc.text(
          `  - ${d.name} (${d.standard_serving}) — ${d.calories} kcal, ${d.protein}g protein, ${d.fibre}g fibre`,
          24,
          y
        );
        y += 5;
      });
    } else {
      doc.text('  - Standard mess prep scheduled', 24, y);
      y += 5;
    }
  });

  // Footer Disclaimer
  y = 280;
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Disclaimer: Nutrition targets and values are calculated estimates based on ICMR-NIN/IFCT standards. Not medical prescriptions.',
    pageWidth / 2,
    y,
    { align: 'center' }
  );

  doc.save(`NutriMind_Meal_Plan_${dayName}.pdf`);
}

/**
 * Downloads a structured "Daily Intake Report PDF"
 */
export function downloadDailyIntakePdf(
  dateStr: string,
  meals: LoggedMeal[],
  userProfile: UserProfile,
  targets: DailyTargets
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(16, 185, 129); // Emerald Green #10B981
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('NutriMind — Daily Nutrition Intake Report', 14, 17);

  doc.setFontSize(9);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - 14, 17, { align: 'right' });

  // Summary
  let y = 36;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`Date: ${dateStr}`, 14, y);
  doc.text(`Student: ${userProfile.name}`, 80, y);

  // Compute daily totals
  let totalKcal = 0;
  let totalProt = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFibre = 0;
  let totalCost = 0;

  meals.forEach((m) => {
    totalKcal += m.total_calories;
    totalProt += m.total_protein;
    totalCarbs += m.total_carbs;
    totalFat += m.total_fat;
    totalFibre += m.total_fibre;
    totalCost += m.additional_cost_inr;
  });

  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Logged Intake: ${Math.round(totalKcal)} kcal / ${targets.calories} kcal  |  Protein: ${Math.round(totalProt * 10) / 10}g / ${targets.protein_g}g  |  Extra Spending: ₹${totalCost}`,
    14,
    y
  );

  // Targets vs Consumed Table
  y += 8;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, pageWidth - 28, 28, 'F');

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Nutrient', 20, y);
  doc.text('Daily Target', 65, y);
  doc.text('Logged Intake', 105, y);
  doc.text('Remaining / Status', 145, y);

  const metrics = [
    { name: 'Calories', targetLabel: `${targets.calories} kcal`, loggedLabel: `${Math.round(totalKcal)} kcal`, ...calculateNutrientProgress(totalKcal, targets.calories) },
    { name: 'Protein', targetLabel: `${targets.protein_g} g`, loggedLabel: `${Math.round(totalProt * 10) / 10} g`, ...calculateNutrientProgress(totalProt, targets.protein_g) },
    { name: 'Carbohydrates', targetLabel: `${targets.carbs_g} g`, loggedLabel: `${Math.round(totalCarbs * 10) / 10} g`, ...calculateNutrientProgress(totalCarbs, targets.carbs_g) },
    { name: 'Fibre', targetLabel: `${targets.fibre_g} g`, loggedLabel: `${Math.round(totalFibre * 10) / 10} g`, ...calculateNutrientProgress(totalFibre, targets.fibre_g) },
  ];

  metrics.forEach((m) => {
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.text(m.name, 20, y);
    doc.text(m.targetLabel, 65, y);
    doc.text(m.loggedLabel, 105, y);
    const statusText = m.isExcess ? `+${m.excess} excess (${m.percentage}%)` : `${m.remaining} remaining (${m.percentage}%)`;
    doc.text(statusText, 145, y);
  });

  // Logged meals detail
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Logged Meals Breakdown', 14, y);

  meals.forEach((meal) => {
    y += 8;
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y, pageWidth - 14, y);

    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(249, 115, 22);
    doc.text(`${meal.meal_category}: ${meal.mess_base_name} (₹${meal.additional_cost_inr} add-on cost)`, 14, y);

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Totals: ${meal.total_calories} kcal | ${meal.total_protein}g protein | ${meal.total_carbs}g carbs | ${meal.total_fat}g fat | ${meal.total_fibre}g fibre`,
      14,
      y
    );

    if (meal.foods && meal.foods.length > 0) {
      meal.foods.forEach((f) => {
        y += 4.5;
        doc.text(
          `  • ${f.name} (${f.portion}x) [${f.store}]: ${f.calories} kcal, ${f.protein}g protein ${f.price_inr > 0 ? `(₹${f.price_inr})` : '(Prepaid)'}`,
          18,
          y
        );
      });
    }

    if (meal.notes) {
      y += 4.5;
      doc.text(`  Note: "${meal.notes}"`, 18, y);
    }
  });

  // Disclaimer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'NutriMind Campus Nutrition Intelligence. Unofficial tracker for student nutritional wellness.',
    pageWidth / 2,
    285,
    { align: 'center' }
  );

  doc.save(`NutriMind_Daily_Intake_${dateStr}.pdf`);
}

/**
 * Downloads a structured "Date-Range Nutrition Report PDF"
 */
export function downloadRangeReportPdf(
  rangeName: string,
  meals: LoggedMeal[],
  userProfile: UserProfile,
  targets: DailyTargets
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(30, 41, 59); // Slate navy
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('NutriMind — Nutrition Intelligence Report', 14, 18);

  doc.setFontSize(9);
  doc.text(`Report Range: ${rangeName}`, pageWidth - 14, 18, { align: 'right' });

  let y = 38;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Student: ${userProfile.name} | Activity: ${userProfile.activity_level} | Goal: ${userProfile.goal}`, 14, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  // Group by date
  const byDate: Record<string, { kcal: number; prot: number; carbs: number; fat: number; fibre: number; cost: number; count: number }> = {};

  meals.forEach((m) => {
    if (!byDate[m.date]) {
      byDate[m.date] = { kcal: 0, prot: 0, carbs: 0, fat: 0, fibre: 0, cost: 0, count: 0 };
    }
    byDate[m.date].kcal += m.total_calories;
    byDate[m.date].prot += m.total_protein;
    byDate[m.date].carbs += m.total_carbs;
    byDate[m.date].fat += m.total_fat;
    byDate[m.date].fibre += m.total_fibre;
    byDate[m.date].cost += m.additional_cost_inr;
    byDate[m.date].count += 1;
  });

  const dates = Object.keys(byDate).sort();
  const avgKcal = dates.length ? Math.round(dates.reduce((acc, d) => acc + byDate[d].kcal, 0) / dates.length) : 0;
  const avgProt = dates.length ? Math.round((dates.reduce((acc, d) => acc + byDate[d].prot, 0) / dates.length) * 10) / 10 : 0;
  const totalCost = dates.reduce((acc, d) => acc + byDate[d].cost, 0);

  doc.text(
    `Summary: ${dates.length} Days Tracked | Avg Calories: ${avgKcal} kcal (Target: ${targets.calories}) | Avg Protein: ${avgProt}g (Target: ${targets.protein_g}g) | Total Add-on Cost: ₹${totalCost}`,
    14,
    y
  );

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.text('Date-by-Date Intake Summary Table', 14, y);

  y += 6;
  doc.setFillColor(248, 250, 252);
  doc.rect(14, y, pageWidth - 28, 8, 'F');
  doc.setFontSize(8.5);
  doc.text('Date', 18, y + 5);
  doc.text('Meals', 45, y + 5);
  doc.text('Calories', 70, y + 5);
  doc.text('Protein', 100, y + 5);
  doc.text('Carbs', 130, y + 5);
  doc.text('Fat', 155, y + 5);
  doc.text('Add-on Cost', 175, y + 5);

  dates.forEach((d) => {
    y += 6.5;
    const row = byDate[d];
    doc.setFont('helvetica', 'normal');
    doc.text(d, 18, y + 4);
    doc.text(`${row.count} meals`, 45, y + 4);
    doc.text(`${Math.round(row.kcal)} kcal`, 70, y + 4);
    doc.text(`${Math.round(row.prot)} g`, 100, y + 4);
    doc.text(`${Math.round(row.carbs)} g`, 130, y + 4);
    doc.text(`${Math.round(row.fat)} g`, 155, y + 4);
    doc.text(`₹${row.cost}`, 175, y + 4);
  });

  y = 280;
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('NutriMind — Student Campus Nutrition Report', pageWidth / 2, y, { align: 'center' });

  doc.save(`NutriMind_Range_Report_${rangeName.replace(/\s+/g, '_')}.pdf`);
}
