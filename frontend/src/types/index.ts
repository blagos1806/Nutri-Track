// ─── Auth & User ──────────────────────────────────────────────────────────────

export interface User {
  id: number;
  email: string;
  name: string;
  onboarding_completed?: number;
}

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  created_at: string;
  age: number | null;
  weight: number | null;
  weight_unit: 'kg' | 'lbs';
  height: number | null;
  height_unit: 'cm' | 'in';
  gender: 'male' | 'female' | 'other' | null;
  objectives: ObjectiveKey[];
  session_duration: number;
  activity_level: ActivityLevel | null;
  days_per_week: number;
  dietary_restrictions: DietaryRestriction[];
  fitness_level: FitnessLevel | null;
  muscle_groups: MuscleGroup[];
  muscle_groups_per_day: number;
  onboarding_completed: number;
}

// ─── Enums / Unions ───────────────────────────────────────────────────────────

export type ObjectiveKey =
  | 'lose_weight'
  | 'gain_muscle'
  | 'maintain_weight'
  | 'improve_endurance'
  | 'improve_flexibility'
  | 'general_fitness'
  | 'athletic_performance';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';
export type DietaryRestriction = 'vegan' | 'vegetarian' | 'gluten_free' | 'dairy_free' | 'keto' | 'halal' | 'kosher';
export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'triceps' | 'biceps' | 'legs' | 'glutes' | 'core' | 'abs' | 'cardio';

// ─── Workout Plan ─────────────────────────────────────────────────────────────

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  rest: string;
  instructions: string;
  musclesWorked: string[];
  difficulty: string;
  equipment: string;
}

export interface WorkoutDay {
  dayName: string;
  focus: string;
  warmup: string[];
  exercises: Exercise[];
  cooldown: string[];
  estimatedDuration: string;
  caloriesBurned: number;
}

export interface WorkoutPlan {
  planName: string;
  objective: string;
  daysPerWeek: number;
  estimatedDuration: string;
  overview: string;
  weeklySchedule: WorkoutDay[];
  generalTips: string[];
  progressionAdvice: string;
  restDayActivities: string[];
}

// ─── Diet Plan ────────────────────────────────────────────────────────────────

export interface Macros {
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
}

export interface FoodItem {
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  benefits: string;
}

export interface Meal {
  name: string;
  time: string;
  targetCalories: number;
  foods: FoodItem[];
  alternatives: string[];
  prepTime: string;
  mealPrepTip: string;
}

export interface Supplement {
  name: string;
  purpose: string;
  timing: string;
  optional: boolean;
}

export interface ShoppingList {
  proteins: string[];
  carbohydrates: string[];
  vegetables: string[];
  fruits: string[];
  healthyFats: string[];
  other: string[];
}

export interface DietDay {
  dayName: string;
  meals: Meal[];
}

export interface DietPlan {
  planName: string;
  objective: string;
  dailyCalories: number;
  macros: Macros;
  hydration: string;
  weeklyMeals: DietDay[];
  shoppingList: ShoppingList;
  supplements: Supplement[];
  foodsToAvoid: string[];
  mealPrepGuide: string;
  tips: string[];
}

// ─── Calisthenics Plan ────────────────────────────────────────────────────────

export interface CalisthenicsExercise {
  name: string;
  sets: number;
  reps: string;
  rest: string;
  instructions: string;
  musclesWorked: string[];
  difficulty: string;
  equipment: string;
  easierVariation: string;
  harderVariation: string;
}

export interface CalisthenicsDay {
  dayName: string;
  focus: string;
  warmup: string[];
  exercises: CalisthenicsExercise[];
  cooldown: string[];
  estimatedDuration: string;
  caloriesBurned: number;
}

export interface CalisthenicsPlan {
  planName: string;
  objective: string;
  level: string;
  daysPerWeek: number;
  estimatedDuration: string;
  equipment: string[];
  overview: string;
  weeklySchedule: CalisthenicsDay[];
  skillWork: string[];
  generalTips: string[];
  progressionAdvice: string;
  restDayActivities: string[];
}

// ─── Progress ─────────────────────────────────────────────────────────────────

export interface ProgressEntry {
  id: number;
  user_id: number;
  date: string;
  weight: number | null;
  workout_completed: number;
  water_intake: number | null;
  mood: string | null;
  energy_level: number | null;
  notes: string | null;
  created_at: string;
}

export interface ProgressStats {
  streak: number;
  workoutsCompleted: number;
  totalEntries: number;
  latestWeight: number | null;
  weightChange: number | null;
  today: string;
  hasLoggedToday: boolean;
}
