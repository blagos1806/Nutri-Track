import jsPDF from 'jspdf';
import type { DietPlan, WorkoutPlan, CalisthenicsPlan } from '../types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsv(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(cells: (string | number | undefined | null)[]): string {
  return cells.map(escapeCsv).join(',');
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().replace(/\s+/g, '_');
}

// ─── PDF helpers ──────────────────────────────────────────────────────────────

function addPageIfNeeded(doc: jsPDF, y: number, margin: number, lineHeight: number): number {
  if (y > doc.internal.pageSize.getHeight() - margin) {
    doc.addPage();
    return margin;
  }
  return y;
}

function addWrappedText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number, margin: number): number {
  const lines = doc.splitTextToSize(text, maxWidth);
  for (const line of lines) {
    y = addPageIfNeeded(doc, y, margin, lineHeight);
    doc.text(line, x, y);
    y += lineHeight;
  }
  return y;
}

// ─── Diet Plan Export ─────────────────────────────────────────────────────────

export function exportDietPlanPdf(plan: DietPlan) {
  const doc = new jsPDF();
  const margin = 15;
  const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const lh = 6;
  let y = margin;

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(plan.planName, margin, y);
  y += 10;

  // Objective & calories
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Objective: ${plan.objective}   |   Daily Calories: ${plan.dailyCalories} kcal`, margin, y);
  y += 6;
  doc.text(`Macros: Protein ${plan.macros.protein}g  |  Carbs ${plan.macros.carbs}g  |  Fats ${plan.macros.fats}g  |  Fiber ${plan.macros.fiber}g`, margin, y);
  y += 6;
  doc.text(`Hydration: ${plan.hydration}`, margin, y);
  y += 10;

  // Weekly meals
  for (const day of plan.weeklyMeals ?? []) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(day.dayName, margin, y);
    y += 8;

    for (const meal of day.meals) {
      y = addPageIfNeeded(doc, y, margin, lh);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(`${meal.name} (${meal.time})`, margin + 2, y);
      y += 6;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      for (const food of meal.foods) {
        y = addPageIfNeeded(doc, y, margin, lh);
        doc.text(`• ${food.name} — ${food.portion}  (${food.calories} kcal, P:${food.protein}g C:${food.carbs}g F:${food.fats}g)`, margin + 4, y);
        y += 5;
      }
      y += 3;
    }
    y += 4;
  }

  // Shopping list
  if (plan.shoppingList) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('Shopping List', margin, y);
    y += 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    const categories = ['proteins', 'carbohydrates', 'vegetables', 'fruits', 'healthyFats', 'other'] as const;
    for (const cat of categories) {
      const items = plan.shoppingList[cat];
      if (items?.length) {
        y = addPageIfNeeded(doc, y, margin, lh);
        doc.setFont('helvetica', 'bold');
        doc.text(`${cat.charAt(0).toUpperCase() + cat.slice(1)}:`, margin + 2, y);
        y += 5;
        doc.setFont('helvetica', 'normal');
        y = addWrappedText(doc, items.join(', '), margin + 4, y, pageWidth - 4, 5, margin);
        y += 3;
      }
    }
    y += 4;
  }

  // Tips
  if (plan.tips?.length) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('Tips', margin, y);
    y += 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    for (const tip of plan.tips) {
      y = addWrappedText(doc, `• ${tip}`, margin + 2, y, pageWidth - 2, 5, margin);
      y += 2;
    }
  }

  doc.save(`${sanitizeFilename(plan.planName)}.pdf`);
}

export function exportDietPlanCsv(plan: DietPlan) {
  const rows: string[] = [];
  rows.push(csvRow(['Day', 'Meal', 'Time', 'Food', 'Portion', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fats (g)', 'Benefits']));

  for (const day of plan.weeklyMeals ?? []) {
    for (const meal of day.meals) {
      for (const food of meal.foods) {
        rows.push(csvRow([day.dayName, meal.name, meal.time, food.name, food.portion, food.calories, food.protein, food.carbs, food.fats, food.benefits]));
      }
    }
  }

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${sanitizeFilename(plan.planName)}.csv`);
}

// ─── Workout Plan Export ──────────────────────────────────────────────────────

export function exportWorkoutPlanPdf(plan: WorkoutPlan) {
  const doc = new jsPDF();
  const margin = 15;
  const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const lh = 6;
  let y = margin;

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(plan.planName, margin, y);
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Objective: ${plan.objective}  |  ${plan.daysPerWeek} days/week  |  ${plan.estimatedDuration}`, margin, y);
  y += 6;
  y = addWrappedText(doc, plan.overview, margin, y, pageWidth, 5, margin);
  y += 6;

  for (const day of plan.weeklySchedule ?? []) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(`${day.dayName} — ${day.focus}`, margin, y);
    y += 6;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Duration: ${day.estimatedDuration}  |  ~${day.caloriesBurned} kcal burned`, margin + 2, y);
    y += 6;

    if (day.warmup?.length) {
      doc.setFont('helvetica', 'bold');
      doc.text('Warm-up:', margin + 2, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, day.warmup.join(', '), margin + 4, y, pageWidth - 4, 5, margin);
      y += 3;
    }

    for (const ex of day.exercises) {
      y = addPageIfNeeded(doc, y, margin, lh);
      doc.setFont('helvetica', 'bold');
      doc.text(`• ${ex.name}`, margin + 4, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.text(`${ex.sets} sets × ${ex.reps}  |  Rest: ${ex.rest}  |  ${ex.equipment}`, margin + 6, y);
      y += 5;
      y = addWrappedText(doc, ex.instructions, margin + 6, y, pageWidth - 8, 5, margin);
      y += 3;
    }

    if (day.cooldown?.length) {
      doc.setFont('helvetica', 'bold');
      doc.text('Cool-down:', margin + 2, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, day.cooldown.join(', '), margin + 4, y, pageWidth - 4, 5, margin);
      y += 3;
    }
    y += 6;
  }

  // General tips
  if (plan.generalTips?.length) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('General Tips', margin, y);
    y += 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    for (const tip of plan.generalTips) {
      y = addWrappedText(doc, `• ${tip}`, margin + 2, y, pageWidth - 2, 5, margin);
      y += 2;
    }
  }

  doc.save(`${sanitizeFilename(plan.planName)}.pdf`);
}

export function exportWorkoutPlanCsv(plan: WorkoutPlan) {
  const rows: string[] = [];
  rows.push(csvRow(['Day', 'Focus', 'Exercise', 'Sets', 'Reps', 'Rest', 'Equipment', 'Muscles Worked', 'Difficulty', 'Instructions']));

  for (const day of plan.weeklySchedule ?? []) {
    for (const ex of day.exercises) {
      rows.push(csvRow([day.dayName, day.focus, ex.name, ex.sets, ex.reps, ex.rest, ex.equipment, ex.musclesWorked?.join('; '), ex.difficulty, ex.instructions]));
    }
  }

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${sanitizeFilename(plan.planName)}.csv`);
}

// ─── Calisthenics Plan Export ─────────────────────────────────────────────────

export function exportCalisthenicsPlanPdf(plan: CalisthenicsPlan) {
  const doc = new jsPDF();
  const margin = 15;
  const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const lh = 6;
  let y = margin;

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(plan.planName, margin, y);
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Objective: ${plan.objective}  |  Level: ${plan.level}  |  ${plan.daysPerWeek} days/week  |  ${plan.estimatedDuration}`, margin, y);
  y += 6;
  y = addWrappedText(doc, plan.overview, margin, y, pageWidth, 5, margin);
  y += 6;

  if (plan.equipment?.length) {
    doc.text(`Equipment: ${plan.equipment.join(', ')}`, margin, y);
    y += 8;
  }

  for (const day of plan.weeklySchedule ?? []) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(`${day.dayName} — ${day.focus}`, margin, y);
    y += 6;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Duration: ${day.estimatedDuration}  |  ~${day.caloriesBurned} kcal burned`, margin + 2, y);
    y += 6;

    if (day.warmup?.length) {
      doc.setFont('helvetica', 'bold');
      doc.text('Warm-up:', margin + 2, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, day.warmup.join(', '), margin + 4, y, pageWidth - 4, 5, margin);
      y += 3;
    }

    for (const ex of day.exercises) {
      y = addPageIfNeeded(doc, y, margin, lh);
      doc.setFont('helvetica', 'bold');
      doc.text(`• ${ex.name}`, margin + 4, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.text(`${ex.sets} sets × ${ex.reps}  |  Rest: ${ex.rest}  |  ${ex.equipment}`, margin + 6, y);
      y += 5;
      y = addWrappedText(doc, ex.instructions, margin + 6, y, pageWidth - 8, 5, margin);
      if (ex.easierVariation) {
        y = addWrappedText(doc, `Easier: ${ex.easierVariation}`, margin + 6, y, pageWidth - 8, 5, margin);
      }
      if (ex.harderVariation) {
        y = addWrappedText(doc, `Harder: ${ex.harderVariation}`, margin + 6, y, pageWidth - 8, 5, margin);
      }
      y += 3;
    }

    if (day.cooldown?.length) {
      doc.setFont('helvetica', 'bold');
      doc.text('Cool-down:', margin + 2, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, day.cooldown.join(', '), margin + 4, y, pageWidth - 4, 5, margin);
      y += 3;
    }
    y += 6;
  }

  // Skill work
  if (plan.skillWork?.length) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('Skill Work', margin, y);
    y += 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    for (const s of plan.skillWork) {
      y = addWrappedText(doc, `• ${s}`, margin + 2, y, pageWidth - 2, 5, margin);
      y += 2;
    }
    y += 4;
  }

  // General tips
  if (plan.generalTips?.length) {
    y = addPageIfNeeded(doc, y, margin, lh);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('General Tips', margin, y);
    y += 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    for (const tip of plan.generalTips) {
      y = addWrappedText(doc, `• ${tip}`, margin + 2, y, pageWidth - 2, 5, margin);
      y += 2;
    }
  }

  doc.save(`${sanitizeFilename(plan.planName)}.pdf`);
}

export function exportCalisthenicsPlanCsv(plan: CalisthenicsPlan) {
  const rows: string[] = [];
  rows.push(csvRow(['Day', 'Focus', 'Exercise', 'Sets', 'Reps', 'Rest', 'Equipment', 'Muscles Worked', 'Difficulty', 'Instructions', 'Easier Variation', 'Harder Variation']));

  for (const day of plan.weeklySchedule ?? []) {
    for (const ex of day.exercises) {
      rows.push(csvRow([day.dayName, day.focus, ex.name, ex.sets, ex.reps, ex.rest, ex.equipment, ex.musclesWorked?.join('; '), ex.difficulty, ex.instructions, ex.easierVariation, ex.harderVariation]));
    }
  }

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${sanitizeFilename(plan.planName)}.csv`);
}
