import OpenAI from 'openai';

export interface UserProfile {
  name?: string;
  age: number;
  weight: number;
  weight_unit: string;
  height: number;
  height_unit: string;
  gender: string;
  objectives: string[];        // primary is [0], secondary is [1] if present
  session_duration_min?: number; // preferred session length in minutes
  activity_level: string;
  days_per_week: number;
  dietary_restrictions: string[];
  fitness_level: string;
  muscle_groups?: string[];       // empty / undefined = train all
  muscle_groups_per_day?: number; // 1–4, 0 = auto
  preferred_workout_days?: string[]; // optional explicit weekdays, e.g. ['Monday', 'Wednesday']
  workout_notes?: string; // free-text instructions from user
}

// ─── BMR / TDEE helpers ──────────────────────────────────────────────────────

function toKg(weight: number, unit: string): number {
  return unit === 'lbs' ? weight * 0.453592 : weight;
}
function toCm(height: number, unit: string): number {
  return unit === 'in' ? height * 2.54 : height;
}

export function calculateBMR(profile: UserProfile): number {
  const wKg = toKg(profile.weight, profile.weight_unit);
  const hCm = toCm(profile.height, profile.height_unit);
  if (profile.gender === 'female') {
    return 10 * wKg + 6.25 * hCm - 5 * profile.age - 161;
  }
  return 10 * wKg + 6.25 * hCm - 5 * profile.age + 5;
}

export function calculateTDEE(profile: UserProfile): number {
  const bmr = calculateBMR(profile);
  const multipliers: Record<string, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };
  return Math.round(bmr * (multipliers[profile.activity_level] || 1.55));
}

function targetCalories(profile: UserProfile): number {
  const tdee = calculateTDEE(profile);
  const adjustments: Record<string, number> = {
    lose_weight: -500,
    gain_muscle: 350,
    maintain_weight: 0,
    improve_endurance: 100,
    improve_flexibility: 0,
    general_fitness: 0,
    athletic_performance: 250,
  };
  const primary = profile.objectives[0] || 'general_fitness';
  const secondary = profile.objectives[1];
  const primaryAdj = adjustments[primary] || 0;
  const secondaryAdj = secondary ? (adjustments[secondary] || 0) : 0;
  const adj = secondary ? Math.round((primaryAdj + secondaryAdj) / 2) : primaryAdj;
  return Math.max(1200, tdee + adj);
}

// ─── Exercise database ────────────────────────────────────────────────────────

const exercises = {
  chest: {
    beginner: [
      { name: 'Push-ups', sets: 3, reps: '10-15', rest: '60s', equipment: 'None', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'Start in plank position, hands shoulder-width apart. Lower until chest nearly touches floor then push back up. Keep core braced.' },
      { name: 'Incline Push-ups', sets: 3, reps: '12-15', rest: '60s', equipment: 'Raised surface', musclesWorked: ['Upper Chest', 'Shoulders'], instructions: 'Place hands on a raised surface (bench, chair). Perform push-up motion at an upward angle.' },
      { name: 'Knee Push-ups', sets: 3, reps: '12-15', rest: '60s', equipment: 'None', musclesWorked: ['Chest', 'Triceps'], instructions: 'Same as push-ups but with knees on the floor. Great stepping stone to full push-ups.' },
    ],
    intermediate: [
      { name: 'Dumbbell Bench Press', sets: 4, reps: '8-12', rest: '75s', equipment: 'Dumbbells, bench', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'Lie on bench, dumbbells at chest height. Press upward until arms are extended. Lower with control.' },
      { name: 'Wide-grip Push-ups', sets: 3, reps: '10-15', rest: '60s', equipment: 'None', musclesWorked: ['Outer Chest'], instructions: 'Push-up with hands wider than shoulder-width for greater chest activation.' },
      { name: 'Diamond Push-ups', sets: 3, reps: '8-12', rest: '60s', equipment: 'None', musclesWorked: ['Inner Chest', 'Triceps'], instructions: 'Form a diamond shape with hands below chest. Press up, keeping elbows close.' },
    ],
    advanced: [
      { name: 'Barbell Bench Press', sets: 5, reps: '5-8', rest: '90s', equipment: 'Barbell, bench', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'Grip bar slightly wider than shoulders. Lower to chest with control. Drive bar up explosively.' },
      { name: 'Decline Push-ups', sets: 4, reps: '12-15', rest: '60s', equipment: 'Raised surface', musclesWorked: ['Lower Chest'], instructions: 'Feet elevated on bench, hands on floor. Targets the lower chest.' },
    ],
  },
  back: {
    beginner: [
      { name: 'Superman', sets: 3, reps: '15', rest: '45s', equipment: 'None', musclesWorked: ['Lower Back', 'Glutes'], instructions: 'Lie face down. Simultaneously lift arms, chest, and legs off the floor. Hold 2 seconds at top.' },
      { name: 'Bird-dog', sets: 3, reps: '10 each side', rest: '45s', equipment: 'None', musclesWorked: ['Lower Back', 'Core', 'Glutes'], instructions: 'On hands and knees, extend opposite arm and leg simultaneously. Keep back flat.' },
      { name: 'Dumbbell Row (supported)', sets: 3, reps: '10-12 each', rest: '60s', equipment: 'Dumbbell, bench', musclesWorked: ['Back', 'Biceps'], instructions: 'One hand on bench for support. Pull dumbbell to hip, elbow stays close to torso.' },
    ],
    intermediate: [
      { name: 'Bent-over Dumbbell Row', sets: 4, reps: '10-12', rest: '75s', equipment: 'Dumbbells', musclesWorked: ['Upper Back', 'Lats', 'Biceps'], instructions: 'Hinge at hips, back flat. Pull dumbbells to hips simultaneously, then lower with control.' },
      { name: 'Resistance Band Lat Pulldown', sets: 3, reps: '12-15', rest: '60s', equipment: 'Resistance band', musclesWorked: ['Lats', 'Biceps'], instructions: 'Anchor band above. Pull downward squeezing shoulder blades together.' },
      { name: 'Seated Cable Row', sets: 4, reps: '10-12', rest: '75s', equipment: 'Cable machine', musclesWorked: ['Middle Back', 'Biceps'], instructions: 'Pull handle to torso, elbows back. Squeeze back muscles at the end of movement.' },
    ],
    advanced: [
      { name: 'Pull-ups', sets: 4, reps: '6-10', rest: '90s', equipment: 'Pull-up bar', musclesWorked: ['Lats', 'Biceps', 'Rear Deltoids'], instructions: 'Hang from bar, pull yourself up until chin clears bar. Full extension at bottom.' },
      { name: 'Deadlift', sets: 4, reps: '5-6', rest: '120s', equipment: 'Barbell', musclesWorked: ['Full Back', 'Hamstrings', 'Glutes', 'Core'], instructions: 'Bar over mid-foot, back flat. Drive through heels to stand. Lower with control.' },
    ],
  },
  shoulders: {
    beginner: [
      { name: 'Lateral Raises', sets: 3, reps: '12-15', rest: '45s', equipment: 'Light dumbbells', musclesWorked: ['Side Deltoids'], instructions: 'Stand tall, raise dumbbell arms out to sides to shoulder height. Lower slowly.' },
      { name: 'Front Raises', sets: 3, reps: '12-15', rest: '45s', equipment: 'Light dumbbells', musclesWorked: ['Front Deltoids'], instructions: 'Raise dumbbells straight in front to shoulder height, lower with control.' },
      { name: 'Pike Push-ups', sets: 3, reps: '8-12', rest: '60s', equipment: 'None', musclesWorked: ['Shoulders', 'Triceps'], instructions: 'Form an inverted V with hips high. Bend elbows to lower head toward floor, then push back up.' },
    ],
    intermediate: [
      { name: 'Dumbbell Shoulder Press', sets: 4, reps: '10-12', rest: '75s', equipment: 'Dumbbells', musclesWorked: ['Front & Side Deltoids', 'Triceps'], instructions: 'Press dumbbells overhead from ear height. Control the descent.' },
      { name: 'Arnold Press', sets: 3, reps: '10-12', rest: '75s', equipment: 'Dumbbells', musclesWorked: ['All Deltoid Heads'], instructions: 'Start with palms facing you at chin height. Rotate and press overhead simultaneously.' },
    ],
    advanced: [
      { name: 'Barbell Overhead Press', sets: 5, reps: '5-8', rest: '90s', equipment: 'Barbell', musclesWorked: ['Deltoids', 'Triceps', 'Core'], instructions: 'Press bar from front rack position overhead to full extension. Tight core throughout.' },
      { name: 'Handstand Push-up Negatives', sets: 3, reps: '5-8', rest: '90s', equipment: 'Wall', musclesWorked: ['Shoulders', 'Triceps'], instructions: 'Kick up into handstand against wall. Slowly lower head to ground in 5-8 seconds.' },
    ],
  },
  triceps: {
    beginner: [
      { name: 'Tricep Dips (chair)', sets: 3, reps: '10-15', rest: '60s', equipment: 'Chair', musclesWorked: ['Triceps', 'Chest'], instructions: 'Hands on chair edge behind you, legs extended. Lower hips then push back up.' },
      { name: 'Overhead Tricep Extension', sets: 3, reps: '12-15', rest: '45s', equipment: 'Dumbbell', musclesWorked: ['Triceps'], instructions: 'Hold one dumbbell overhead with both hands. Lower behind head bending at elbows, then extend.' },
    ],
    intermediate: [
      { name: 'Skull Crushers', sets: 3, reps: '10-12', rest: '60s', equipment: 'Dumbbells/EZ-bar', musclesWorked: ['Triceps'], instructions: 'Lie on bench, arms extended. Lower weight to forehead by bending elbows only, then extend.' },
      { name: 'Close-grip Push-ups', sets: 3, reps: '10-15', rest: '60s', equipment: 'None', musclesWorked: ['Triceps', 'Chest'], instructions: 'Push-ups with hands close together. Elbows track along body.' },
    ],
    advanced: [
      { name: 'Weighted Dips', sets: 4, reps: '8-12', rest: '90s', equipment: 'Dip bars, weight belt', musclesWorked: ['Triceps', 'Lower Chest'], instructions: 'Lean slightly forward on dip bars with added weight. Lower, then fully extend arms.' },
    ],
  },
  biceps: {
    beginner: [
      { name: 'Dumbbell Bicep Curl', sets: 3, reps: '12-15', rest: '45s', equipment: 'Dumbbells', musclesWorked: ['Biceps'], instructions: 'Stand, curl dumbbells from hip to shoulder. Keep elbows fixed at sides.' },
      { name: 'Hammer Curl', sets: 3, reps: '12-15', rest: '45s', equipment: 'Dumbbells', musclesWorked: ['Biceps', 'Brachialis', 'Forearms'], instructions: 'Thumbs-up grip, curl upward. Targets brachialis and forearms more.' },
    ],
    intermediate: [
      { name: 'Concentration Curl', sets: 3, reps: '10-12 each', rest: '45s', equipment: 'Dumbbell', musclesWorked: ['Biceps Peak'], instructions: 'Seated, elbow braced on inner thigh. Curl through full range of motion.' },
      { name: 'Incline Dumbbell Curl', sets: 3, reps: '10-12', rest: '60s', equipment: 'Dumbbells, incline bench', musclesWorked: ['Biceps Long Head'], instructions: 'Lie on incline bench, arms hanging. Curl fully for a greater stretch at the bottom.' },
    ],
    advanced: [
      { name: 'Barbell Curl', sets: 4, reps: '8-12', rest: '60s', equipment: 'Barbell', musclesWorked: ['Biceps'], instructions: 'Grip barbell shoulder-width. Curl to shoulder height, full extension at bottom.' },
    ],
  },
  forearms: {
    beginner: [
      { name: 'Wrist Curl', sets: 3, reps: '15-20', rest: '45s', equipment: 'Light dumbbells', musclesWorked: ['Forearms', 'Forearm Flexors'], instructions: 'Rest forearms on thighs or bench, palms up, and curl wrists upward under control.' },
      { name: 'Reverse Wrist Curl', sets: 3, reps: '15-20', rest: '45s', equipment: 'Light dumbbells', musclesWorked: ['Forearms', 'Forearm Extensors'], instructions: 'Use an overhand grip and lift only through wrist extension with slow tempo.' },
    ],
    intermediate: [
      { name: 'Hammer Curl', sets: 3, reps: '10-12', rest: '60s', equipment: 'Dumbbells', musclesWorked: ['Brachialis', 'Forearms', 'Brachioradialis'], instructions: 'Hold a neutral grip and curl with elbows fixed to bias forearms and brachialis.' },
      { name: 'Farmer Carry', sets: 4, reps: '30-40 m', rest: '60s', equipment: 'Dumbbells or kettlebells', musclesWorked: ['Forearms', 'Grip', 'Traps'], instructions: 'Walk with heavy weights at your sides while keeping posture tall and grip tight.' },
    ],
    advanced: [
      { name: 'Plate Pinch Hold', sets: 4, reps: '30-45s', rest: '60s', equipment: 'Weight plates', musclesWorked: ['Forearms', 'Grip'], instructions: 'Pinch weight plates together using fingers and thumb, holding as long as possible.' },
      { name: 'Behind-the-back Wrist Curl', sets: 4, reps: '12-15', rest: '60s', equipment: 'Barbell', musclesWorked: ['Forearms', 'Forearm Flexors'], instructions: 'Hold barbell behind body and curl wrists upward for direct forearm work.' },
    ],
  },
  legs: {
    beginner: [
      { name: 'Bodyweight Squats', sets: 3, reps: '15-20', rest: '60s', equipment: 'None', musclesWorked: ['Quads', 'Glutes', 'Hamstrings'], instructions: 'Stand with feet shoulder-width. Lower until thighs parallel. Drive through heels to stand.' },
      { name: 'Glute Bridge', sets: 3, reps: '15-20', rest: '45s', equipment: 'None', musclesWorked: ['Glutes', 'Hamstrings'], instructions: 'Lie on floor, feet flat. Drive hips up squeezing glutes at the top. Lower slowly.' },
      { name: 'Reverse Lunge', sets: 3, reps: '10 each leg', rest: '60s', equipment: 'None', musclesWorked: ['Quads', 'Glutes'], instructions: 'Step backward into lunge position. Both knees at 90°. Drive front foot to return.' },
      { name: 'Wall Sit', sets: 3, reps: '30-45s', rest: '60s', equipment: 'Wall', musclesWorked: ['Quads', 'Glutes'], instructions: 'Back against wall, thighs parallel to floor. Hold position. Build endurance.' },
    ],
    intermediate: [
      { name: 'Goblet Squat', sets: 4, reps: '10-15', rest: '75s', equipment: 'Dumbbell or kettlebell', musclesWorked: ['Quads', 'Glutes', 'Core'], instructions: 'Hold weight at chest, squat deep keeping chest up and elbows inside knees.' },
      { name: 'Romanian Deadlift', sets: 3, reps: '10-12', rest: '75s', equipment: 'Dumbbells or barbell', musclesWorked: ['Hamstrings', 'Glutes', 'Lower Back'], instructions: 'Hinge at hips with soft knees. Lower weight along legs until a strong hamstring stretch, then drive hips forward.' },
      { name: 'Walking Lunges', sets: 3, reps: '10 each leg', rest: '75s', equipment: 'Optional dumbbells', musclesWorked: ['Quads', 'Glutes', 'Hamstrings'], instructions: 'Step into lunge, bring back knee nearly to floor. Alternate legs walking forward.' },
      { name: 'Hip Thrust', sets: 4, reps: '12-15', rest: '60s', equipment: 'Bench, optional barbell', musclesWorked: ['Glutes', 'Hamstrings'], instructions: 'Upper back on bench, drive hips up with weight across hips. Squeeze glutes at top.' },
    ],
    advanced: [
      { name: 'Barbell Back Squat', sets: 5, reps: '4-6', rest: '120s', equipment: 'Barbell, squat rack', musclesWorked: ['Quads', 'Glutes', 'Hamstrings', 'Core'], instructions: 'Bar on traps, descent until hip crease below parallel. Drive through heels explosively.' },
      { name: 'Bulgarian Split Squat', sets: 4, reps: '8-10 each leg', rest: '90s', equipment: 'Dumbbells, bench', musclesWorked: ['Quads', 'Glutes'], instructions: 'Rear foot elevated on bench. Lower front knee toward floor then drive back up.' },
      { name: 'Nordic Hamstring Curl', sets: 3, reps: '5-8', rest: '90s', equipment: 'Partner or machine', musclesWorked: ['Hamstrings'], instructions: 'Kneel with feet anchored. Slowly lower chest to floor controlling the descent with hamstrings.' },
    ],
  },
  glutes: {
    beginner: [
      { name: 'Glute Bridge', sets: 3, reps: '15-20', rest: '45s', equipment: 'None', musclesWorked: ['Glutes', 'Hamstrings'], instructions: 'Lie on your back with knees bent. Drive hips up, squeeze glutes hard at the top, and lower with control.' },
      { name: 'Bodyweight Hip Thrust', sets: 3, reps: '12-15', rest: '60s', equipment: 'Bench or sofa edge', musclesWorked: ['Glutes', 'Hamstrings'], instructions: 'Upper back on a bench, feet planted. Thrust hips up and pause at lockout for 1-2 seconds.' },
      { name: 'Donkey Kicks', sets: 3, reps: '12 each side', rest: '45s', equipment: 'None', musclesWorked: ['Glute Max', 'Core'], instructions: 'From all fours, kick one heel upward while keeping knee bent at 90 degrees and hips level.' },
    ],
    intermediate: [
      { name: 'Barbell Hip Thrust', sets: 4, reps: '8-12', rest: '75s', equipment: 'Barbell, bench', musclesWorked: ['Glutes', 'Hamstrings'], instructions: 'Place shoulder blades on bench, bar on hips. Drive through heels and fully extend hips.' },
      { name: 'Cable Kickback', sets: 3, reps: '12-15 each side', rest: '60s', equipment: 'Cable machine', musclesWorked: ['Glutes'], instructions: 'Attach ankle strap and extend leg backward with slight knee bend. Avoid arching your lower back.' },
      { name: 'Step-up (Glute Bias)', sets: 3, reps: '10 each leg', rest: '60s', equipment: 'Bench, optional dumbbells', musclesWorked: ['Glutes', 'Quads'], instructions: 'Use a high box, lean slightly forward, and drive through the front heel.' },
    ],
    advanced: [
      { name: 'Single-leg Hip Thrust', sets: 4, reps: '8-10 each side', rest: '75s', equipment: 'Bench, optional plate', musclesWorked: ['Glutes', 'Core'], instructions: 'Perform hip thrusts one leg at a time with full hip extension and a strong top squeeze.' },
      { name: 'Romanian Deadlift (Glute Bias)', sets: 4, reps: '6-8', rest: '90s', equipment: 'Barbell', musclesWorked: ['Glutes', 'Hamstrings', 'Lower Back'], instructions: 'Keep slight knee bend, hinge deep, and drive hips forward focusing on glute contraction.' },
    ],
  },
  core: {
    beginner: [
      { name: 'Plank', sets: 3, reps: '20-30s', rest: '45s', equipment: 'None', musclesWorked: ['Core', 'Shoulders'], instructions: 'Forearms and toes on floor. Maintain straight body line. Do not let hips sag.' },
      { name: 'Dead Bug', sets: 3, reps: '8 each side', rest: '45s', equipment: 'None', musclesWorked: ['Deep Core'], instructions: 'Lie on back, arms up and knees bent at 90°. Slowly extend opposite arm and leg toward floor.' },
      { name: 'Crunches', sets: 3, reps: '15-20', rest: '45s', equipment: 'None', musclesWorked: ['Rectus Abdominis'], instructions: 'Feet flat on floor. Curl shoulders toward knees using abs. Lower with control.' },
    ],
    intermediate: [
      { name: 'Bicycle Crunches', sets: 3, reps: '15 each side', rest: '45s', equipment: 'None', musclesWorked: ['Obliques', 'Core'], instructions: 'Alternate elbow to opposite knee while extending the other leg. Slow and controlled.' },
      { name: 'Russian Twist', sets: 3, reps: '15 each side', rest: '45s', equipment: 'Optional dumbbell', musclesWorked: ['Obliques'], instructions: 'Seated, lean back slightly, feet lifted. Rotate torso side to side.' },
      { name: 'Leg Raises', sets: 3, reps: '12-15', rest: '45s', equipment: 'None', musclesWorked: ['Lower Abs', 'Hip Flexors'], instructions: 'Lie flat. Raise straight legs to 90°. Lower slowly without touching floor.' },
    ],
    advanced: [
      { name: 'Ab Wheel Rollout', sets: 4, reps: '8-12', rest: '60s', equipment: 'Ab wheel', musclesWorked: ['Full Core', 'Lats'], instructions: 'Kneel behind wheel. Roll forward until body is extended. Pull back using abs.' },
      { name: 'Dragon Flag', sets: 3, reps: '6-8', rest: '90s', equipment: 'Bench', musclesWorked: ['Full Core'], instructions: 'Grip bench behind head. Raise and lower entire body in one rigid unit. Extremely challenging.' },
    ],
  },
  abs: {
    beginner: [
      { name: 'Crunches', sets: 3, reps: '15-20', rest: '45s', equipment: 'None', musclesWorked: ['Upper Abs'], instructions: 'Curl shoulders off the floor using your abs. Keep your lower back grounded.' },
      { name: 'Reverse Crunch', sets: 3, reps: '12-15', rest: '45s', equipment: 'None', musclesWorked: ['Lower Abs'], instructions: 'Bring knees toward chest, lifting hips slightly. Lower slowly without swinging.' },
      { name: 'Dead Bug', sets: 3, reps: '8 each side', rest: '45s', equipment: 'None', musclesWorked: ['Deep Core', 'Abs'], instructions: 'Extend opposite arm and leg while bracing your core and keeping lower back on floor.' },
    ],
    intermediate: [
      { name: 'Hanging Knee Raise', sets: 3, reps: '10-15', rest: '60s', equipment: 'Pull-up bar', musclesWorked: ['Lower Abs', 'Hip Flexors'], instructions: 'Hang from a bar and raise knees under control. Avoid excessive swinging.' },
      { name: 'Toe Touch Crunch', sets: 3, reps: '15', rest: '45s', equipment: 'None', musclesWorked: ['Upper Abs'], instructions: 'Legs straight up, reach hands toward toes with each rep while keeping tempo controlled.' },
      { name: 'V-ups', sets: 3, reps: '10-12', rest: '60s', equipment: 'None', musclesWorked: ['Full Abs'], instructions: 'Simultaneously lift torso and legs to form a V shape. Lower under control.' },
    ],
    advanced: [
      { name: 'Hanging Leg Raise', sets: 4, reps: '8-12', rest: '75s', equipment: 'Pull-up bar', musclesWorked: ['Lower Abs', 'Grip'], instructions: 'Raise straight legs to hip height or higher while minimizing swing.' },
      { name: 'Dragon Flag', sets: 3, reps: '5-8', rest: '90s', equipment: 'Bench', musclesWorked: ['Abs', 'Full Core'], instructions: 'Hold bench behind head and lower body as one rigid lever, then pull back up.' },
    ],
  },
  cardio: {
    beginner: [
      { name: 'Brisk Walk', sets: 1, reps: '20-30 min', rest: 'N/A', equipment: 'None', musclesWorked: ['Full Body'], instructions: 'Maintain a pace where you can still talk but feel mildly breathless. Pump arms.' },
      { name: 'Jumping Jacks', sets: 3, reps: '30', rest: '30s', equipment: 'None', musclesWorked: ['Full Body'], instructions: 'Jump feet out while raising arms overhead, then back to start. Keep a steady rhythm.' },
      { name: 'March in Place', sets: 3, reps: '60s', rest: '30s', equipment: 'None', musclesWorked: ['Legs', 'Core'], instructions: 'Exaggerate the march with high knees. Swing opposite arms.' },
    ],
    intermediate: [
      { name: 'High Knees', sets: 4, reps: '30s', rest: '30s', equipment: 'None', musclesWorked: ['Core', 'Legs', 'Cardio'], instructions: 'Run in place driving knees to hip height. Stay on balls of feet.' },
      { name: 'Mountain Climbers', sets: 4, reps: '30s', rest: '30s', equipment: 'None', musclesWorked: ['Core', 'Shoulders', 'Cardio'], instructions: 'From plank, rapidly alternate driving knees toward chest.' },
      { name: 'Burpees', sets: 4, reps: '10', rest: '45s', equipment: 'None', musclesWorked: ['Full Body'], instructions: 'Squat to floor, jump feet back to plank, do a push-up, jump feet in, explode upward.' },
    ],
    advanced: [
      { name: 'Sprint Intervals', sets: 8, reps: '30s sprint / 90s walk', rest: 'N/A', equipment: 'None', musclesWorked: ['Full Body'], instructions: 'Sprint at maximum effort for 30 seconds. Walk to recover. Repeat.' },
      { name: 'Jump Rope', sets: 5, reps: '60s', rest: '30s', equipment: 'Jump rope', musclesWorked: ['Calves', 'Cardio', 'Coordination'], instructions: 'Jump with both feet, keeping elbows at sides. Progress to single-leg or double-unders.' },
    ],
  },
};

// ─── Workout plan split templates ─────────────────────────────────────────────

type MuscleGroup = keyof typeof exercises;
type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

interface WorkoutPreferences {
  lowImpact: boolean;
  avoidOverhead: boolean;
  noJumping: boolean;
  minimalEquipment: boolean;
  includeConditioningFinisher: boolean;
  mobilityBias: boolean;
}

interface StructuredWorkoutDay {
  order: number;
  dayName: string;
  focus: string;
  groups: MuscleGroup[];
  cardio: boolean;
  cardioDurationLabel?: string;
  targetKeywords: string[];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function normalizeWorkoutText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function parseWorkoutPreferences(notes?: string): WorkoutPreferences {
  const text = normalizeWorkoutText(notes || '');
  return {
    lowImpact: /low[ -]?impact|joint[ -]?friendly|sem impacto|baixo impacto/.test(text),
    avoidOverhead: /no overhead|avoid overhead|without overhead|sem overhead|evitar overhead|avoid shoulder press/.test(text),
    noJumping: /no jumping|avoid jumping|without jumps|sem saltos|evitar saltos/.test(text),
    minimalEquipment: /home workout|minimal equipment|bodyweight only|sem equipamentos|pouco equipamento/.test(text),
    includeConditioningFinisher: /finisher|conditioning|metcon|cardio finisher|short cardio/.test(text),
    mobilityBias: /mobility|flexibility|alongamento|mobilidade/.test(text),
  };
}

function inferGroupsFromStructuredLine(normalizedLine: string): { groups: MuscleGroup[]; targetKeywords: string[] } {
  const groups = new Set<MuscleGroup>();
  const targetKeywords = new Set<string>();

  const addIfMatch = (pattern: RegExp, group: MuscleGroup, target?: string) => {
    if (pattern.test(normalizedLine)) {
      groups.add(group);
      if (target) targetKeywords.add(target);
    }
  };

  addIfMatch(/peito|chest/, 'chest');
  addIfMatch(/costas|back/, 'back');
  addIfMatch(/ombros|shoulders?/, 'shoulders');
  addIfMatch(/triceps/, 'triceps');
  addIfMatch(/biceps/, 'biceps');
  addIfMatch(/antebraco|forearm/, 'forearms', 'forearms');
  addIfMatch(/glute|gluteos|gluteo/, 'glutes', 'glutes');
  addIfMatch(/core/, 'core', 'core');
  addIfMatch(/abs|abdom/, 'abs', 'abs');

  if (/quadriceps|quadric|quads?/.test(normalizedLine)) {
    groups.add('legs');
    targetKeywords.add('quadriceps');
  }

  if (/posterior|hamstring/.test(normalizedLine)) {
    groups.add('legs');
    targetKeywords.add('hamstrings');
    targetKeywords.add('posterior');
  }

  if (/inferior|lower body|legs?/.test(normalizedLine)) {
    groups.add('legs');
  }

  if (/superior|upper body/.test(normalizedLine) && groups.size === 0) {
    groups.add('chest');
    groups.add('back');
    groups.add('shoulders');
  }

  return { groups: Array.from(groups), targetKeywords: Array.from(targetKeywords) };
}

function parseStructuredWorkoutDays(notes?: string): StructuredWorkoutDay[] {
  if (!notes?.trim()) return [];

  const lines = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const parsed = lines
    .map((line) => {
      const match = /^dia\s*(\d+)\s*:?(.*)$/i.exec(line);
      if (!match) return null;

      const order = Number(match[1]);
      const remainder = (match[2] || '').trim().replace(/^[-–—:\s]+/, '');
      const normalizedLine = normalizeWorkoutText(line);
      const { groups, targetKeywords } = inferGroupsFromStructuredLine(normalizedLine);
      const cardioMatch = /cardio\s*[-:]?\s*([\d]+\s*h(?:\s*\d+\s*min)?|[\d]+\s*min)/.exec(normalizedLine);
      const cardio = /cardio/.test(normalizedLine);

      return {
        order,
        dayName: `Day ${order}`,
        focus: remainder || `Day ${order}`,
        groups,
        cardio,
        cardioDurationLabel: cardioMatch?.[1]?.replace(/\s+/g, ' ').trim(),
        targetKeywords,
      } satisfies StructuredWorkoutDay;
    })
    .filter((value): value is StructuredWorkoutDay => Boolean(value))
    .sort((left, right) => left.order - right.order);

  return parsed;
}

function exerciseMatchesTargets(
  exercise: { name: string; equipment: string; instructions: string; musclesWorked: string[] },
  targetKeywords: string[] = [],
): boolean {
  if (!targetKeywords.length) return true;

  const haystack = normalizeWorkoutText(`${exercise.name} ${exercise.instructions} ${(exercise.musclesWorked || []).join(' ')}`);

  return targetKeywords.some((keyword) => {
    if (keyword === 'quadriceps') return /(quad|quadriceps|vastus|rectus femoris)/.test(haystack);
    if (keyword === 'hamstrings' || keyword === 'posterior') return /(hamstring|glute|posterior|romanian deadlift|hip thrust)/.test(haystack);
    if (keyword === 'glutes') return /(glute|hip thrust|bridge|kickback)/.test(haystack);
    if (keyword === 'abs') return /(abs|abdom|crunch|leg raise|v-up|toe touch)/.test(haystack);
    if (keyword === 'core') return /(core|plank|dead bug|russian twist|ab wheel)/.test(haystack);
    if (keyword === 'forearms') return /(forearm|wrist|grip|hammer curl|farmer|pinch)/.test(haystack);
    return haystack.includes(keyword);
  });
}

function exerciseMatchesPreferences(exercise: { name: string; equipment: string; instructions: string }, preferences: WorkoutPreferences): boolean {
  const haystack = `${exercise.name} ${exercise.equipment} ${exercise.instructions}`.toLowerCase();

  if (preferences.avoidOverhead && /(overhead|shoulder press|arnold press|handstand)/.test(haystack)) {
    return false;
  }

  if ((preferences.lowImpact || preferences.noJumping) && /(jump|burpee|sprint|high knees|jump rope|plyo)/.test(haystack)) {
    return false;
  }

  if (preferences.minimalEquipment && /(barbell|cable machine|machine|bench)/.test(haystack)) {
    return false;
  }

  return true;
}

function getEx(group: MuscleGroup, level: FitnessLevel, count = 2, preferences?: WorkoutPreferences, targetKeywords: string[] = []) {
  const pool = exercises[group]?.[level] ?? exercises[group]?.['beginner'] ?? [];
  const preferenceFiltered = preferences ? pool.filter((exercise) => exerciseMatchesPreferences(exercise, preferences)) : pool;
  const targetFiltered = targetKeywords.length
    ? preferenceFiltered.filter((exercise) => exerciseMatchesTargets(exercise, targetKeywords))
    : preferenceFiltered;
  const filteredPool = targetFiltered.length >= count
    ? targetFiltered
    : (preferenceFiltered.length >= count ? preferenceFiltered : pool);
  const effectivePool = filteredPool.length >= count ? filteredPool : pool;
  return shuffle(effectivePool).slice(0, count);
}

function buildWorkoutDay(
  dayName: string,
  focus: string,
  groups: MuscleGroup[],
  level: FitnessLevel,
  cardio = false,
  preferences?: WorkoutPreferences,
  targetKeywords: string[] = [],
  durationHint?: string,
) {
  const exList = groups.flatMap((g) => getEx(g, level, 2, preferences, targetKeywords));
  if (cardio || preferences?.includeConditioningFinisher) exList.push(...getEx('cardio', level, 2, preferences, targetKeywords));
  const duration = durationHint || `${30 + exList.length * 5}–${40 + exList.length * 7} min`;
  const cals = level === 'beginner' ? 200 : level === 'intermediate' ? 300 : 400;
  return {
    dayName,
    focus,
    warmup: preferences?.mobilityBias
      ? ['5 min light cardio (walk/bike)', 'Thoracic rotations 10x each side', 'Hip mobility flow 60s', 'Leg swings 10 each side', 'Shoulder controlled circles 10x each side']
      : ['5 min light cardio (walk/jog)', 'Arm circles 10x each direction', 'Hip circles 10x each direction', 'Leg swings 10 each side'],
    exercises: exList,
    cooldown: preferences?.mobilityBias
      ? ['Cat-cow stretch 60s', 'Hip flexor stretch 45s each side', 'Hamstring stretch 45s each side', 'Child pose with side reach 45s', 'Shoulder cross-body stretch 45s each side']
      : ['Cat-cow stretch 60s', 'Hip flexor stretch 30s each side', 'Hamstring stretch 30s each side', 'Shoulder cross-body stretch 30s each side'],
    estimatedDuration: duration,
    caloriesBurned: cals + exList.length * 15,
  };
}

function applyPreferredDayNames(schedule: Array<{ dayName: string }>, preferredDays: string[] = []) {
  const cleaned = preferredDays
    .map((d) => String(d || '').trim())
    .filter(Boolean)
    .slice(0, schedule.length);
  if (!cleaned.length) return schedule;
  return schedule.map((day, idx) => ({ ...day, dayName: cleaned[idx] || day.dayName }));
}

// Build a schedule from user-chosen muscle groups, cycling them across days
function buildCustomDays(
  days: number,
  groups: MuscleGroup[],
  groupsPerDay: number,
  objective: string,
  level: FitnessLevel,
  preferredDays: string[] = [],
  preferences?: WorkoutPreferences,
) {
  const isLoseWeight = objective === 'lose_weight';
  const isEndurance  = objective === 'improve_endurance';
  const capped = Math.min(Math.max(groupsPerDay, 1), groups.length);
  const chunks: MuscleGroup[][] = [];
  for (let i = 0; i < groups.length; i += capped) {
    chunks.push(groups.slice(i, i + capped));
  }
  const schedule = Array.from({ length: days }, (_, d) => {
    const chunk = chunks[d % chunks.length];
    const focusLabel = chunk.map(g => g.charAt(0).toUpperCase() + g.slice(1)).join(' & ');
    const addCardio = isEndurance || (isLoseWeight && d === days - 1);
    return buildWorkoutDay(`Day ${d + 1}`, focusLabel, chunk, level, addCardio, preferences);
  });
  return applyPreferredDayNames(schedule, preferredDays);
}

function buildStructuredDays(
  structuredDays: StructuredWorkoutDay[],
  level: FitnessLevel,
  preferences?: WorkoutPreferences,
) {
  return structuredDays.map((day) => {
    const groups = day.groups.length > 0 ? day.groups : ['core'];
    const durationHint = day.cardioDurationLabel
      ? `${day.cardioDurationLabel} cardio + strength work`
      : undefined;

    return buildWorkoutDay(
      day.dayName,
      day.focus,
      groups,
      level,
      day.cardio,
      preferences,
      day.targetKeywords,
      durationHint,
    );
  });
}

function buildWeeklySchedule(
  days: number,
  objective: string,
  level: FitnessLevel,
  focusGroups: MuscleGroup[] = [],
  muscleGroupsPerDay = 0,
  preferredDays: string[] = [],
  preferences?: WorkoutPreferences,
  workoutNotes?: string,
) {
  const isEndurance = objective === 'improve_endurance';
  const isFlexibility = objective === 'improve_flexibility';
  const isLoseWeight = objective === 'lose_weight';
  const structuredDays = parseStructuredWorkoutDays(workoutNotes).slice(0, days);

  if (structuredDays.length > 0) {
    return buildStructuredDays(structuredDays, level, preferences);
  }

  if (isFlexibility) {
    const options = [
      buildWorkoutDay('Day 1', 'Full Body Mobility', ['core'], level, false, preferences),
      buildWorkoutDay('Day 2', 'Hip & Lower Body Flexibility', ['legs', 'core'], level, false, preferences),
      buildWorkoutDay('Day 3', 'Upper Body Mobility & Strength', ['chest', 'back', 'shoulders'], level, false, preferences),
      buildWorkoutDay('Day 4', 'Active Recovery & Stretching', ['core'], level, false, preferences),
    ];
    return applyPreferredDayNames(options.slice(0, days), preferredDays);
  }

  // When user has selected specific focus groups, build a custom schedule
  if (focusGroups.length > 0) {
    return buildCustomDays(days, focusGroups, muscleGroupsPerDay || 2, objective, level, preferredDays, preferences);
  }

  const splits: Record<number, Array<{ dayName: string; focus: string; groups: MuscleGroup[]; cardio: boolean }>> = {
    2: [
      { dayName: 'Day 1', focus: 'Full Body A', groups: ['chest', 'back', 'legs', 'core'], cardio: isLoseWeight || isEndurance },
      { dayName: 'Day 2', focus: 'Full Body B', groups: ['shoulders', 'triceps', 'biceps', 'legs', 'core'], cardio: isLoseWeight || isEndurance },
    ],
    3: [
      { dayName: 'Day 1', focus: 'Push (Chest, Shoulders, Triceps)', groups: ['chest', 'shoulders', 'triceps'], cardio: isEndurance },
      { dayName: 'Day 2', focus: 'Pull (Back & Biceps)', groups: ['back', 'biceps'], cardio: isEndurance },
      { dayName: 'Day 3', focus: 'Legs & Core', groups: ['legs', 'core'], cardio: isLoseWeight || isEndurance },
    ],
    4: [
      { dayName: 'Day 1', focus: 'Upper Body A (Push)', groups: ['chest', 'shoulders', 'triceps'], cardio: false },
      { dayName: 'Day 2', focus: 'Lower Body A', groups: ['legs', 'core'], cardio: isLoseWeight },
      { dayName: 'Day 3', focus: 'Upper Body B (Pull)', groups: ['back', 'biceps', 'shoulders'], cardio: false },
      { dayName: 'Day 4', focus: 'Lower Body B & Cardio', groups: ['legs', 'core'], cardio: true },
    ],
    5: [
      { dayName: 'Day 1', focus: 'Chest & Triceps', groups: ['chest', 'triceps'], cardio: false },
      { dayName: 'Day 2', focus: 'Back & Biceps', groups: ['back', 'biceps'], cardio: false },
      { dayName: 'Day 3', focus: 'Shoulders & Core', groups: ['shoulders', 'core'], cardio: isEndurance },
      { dayName: 'Day 4', focus: 'Legs', groups: ['legs', 'core'], cardio: false },
      { dayName: 'Day 5', focus: 'Full Body & Cardio', groups: ['chest', 'legs', 'core'], cardio: true },
    ],
    6: [
      { dayName: 'Day 1', focus: 'Push A', groups: ['chest', 'shoulders', 'triceps'], cardio: false },
      { dayName: 'Day 2', focus: 'Pull A', groups: ['back', 'biceps'], cardio: false },
      { dayName: 'Day 3', focus: 'Legs A', groups: ['legs', 'core'], cardio: false },
      { dayName: 'Day 4', focus: 'Push B (Volume)', groups: ['chest', 'triceps'], cardio: isEndurance },
      { dayName: 'Day 5', focus: 'Pull B (Volume)', groups: ['back', 'biceps', 'core'], cardio: false },
      { dayName: 'Day 6', focus: 'Legs B & Cardio', groups: ['legs', 'core'], cardio: true },
    ],
  };

  const capped = Math.min(Math.max(days, 2), 6) as 2 | 3 | 4 | 5 | 6;
  const splitTemplate = splits[capped] || splits[3];
  const schedule = splitTemplate.map((s) => buildWorkoutDay(s.dayName, s.focus, s.groups, level, s.cardio, preferences));
  return applyPreferredDayNames(schedule, preferredDays);
}

// ─── Fallback workout plan generator ─────────────────────────────────────────

function generateFallbackWorkout(profile: UserProfile) {
  const level = profile.fitness_level as FitnessLevel;
  const preferences = parseWorkoutPreferences(profile.workout_notes);
  const objectiveLabels: Record<string, string> = {
    lose_weight: 'Weight Loss',
    gain_muscle: 'Muscle Building',
    maintain_weight: 'Maintenance',
    improve_endurance: 'Endurance',
    improve_flexibility: 'Flexibility & Mobility',
    general_fitness: 'General Fitness',
    athletic_performance: 'Athletic Performance',
  };
  const primary = profile.objectives[0] || 'general_fitness';
  const secondary = profile.objectives[1];
  const label = secondary
    ? `${objectiveLabels[primary] || 'Fitness'} & ${objectiveLabels[secondary] || 'Fitness'}`
    : (objectiveLabels[primary] || 'Fitness');
  const levelLabel = level.charAt(0).toUpperCase() + level.slice(1);
  const sessionNote = profile.session_duration_min ? ` Sessions are designed to fit within ${profile.session_duration_min} minutes.` : '';
  const notesSummary = profile.workout_notes?.trim()
    ? ` Plan notes from user: ${profile.workout_notes.trim()}`
    : '';
  const preferencesApplied = [
    preferences.lowImpact ? 'low-impact exercise selection' : null,
    preferences.avoidOverhead ? 'overhead movements reduced/avoided' : null,
    preferences.noJumping ? 'jumping drills removed where possible' : null,
    preferences.minimalEquipment ? 'minimal-equipment substitutions preferred' : null,
    preferences.includeConditioningFinisher ? 'short conditioning finishers included' : null,
    preferences.mobilityBias ? 'extra mobility work added to warm-up and cool-down' : null,
  ].filter(Boolean).join(', ');

  return {
    planName: `${labelLabel(profile.days_per_week)}-Day ${label} Plan`,
    objective: label,
    daysPerWeek: profile.days_per_week,
    estimatedDuration: profile.session_duration_min ? `${profile.session_duration_min} min` : (level === 'beginner' ? '30–45 min' : level === 'intermediate' ? '45–60 min' : '60–75 min'),
    overview: `A ${levelLabel.toLowerCase()} ${label.toLowerCase()} program designed for ${profile.days_per_week} training days per week.${sessionNote} ${objective_tip(primary)}${preferencesApplied ? ` Applied preferences: ${preferencesApplied}.` : ''}${notesSummary}`,
    weeklySchedule: buildWeeklySchedule(
      profile.days_per_week,
      primary,
      level,
      (profile.muscle_groups || []) as MuscleGroup[],
      profile.muscle_groups_per_day || 0,
      profile.preferred_workout_days || [],
      preferences,
      profile.workout_notes,
    ),
    generalTips: workoutTips(primary, level).concat(
      preferences.lowImpact ? ['Exercises were filtered toward lower-impact options where possible.'] : [],
      preferences.avoidOverhead ? ['Overhead pressing and similar movements were reduced based on your notes.'] : [],
      preferences.minimalEquipment ? ['This version prefers simpler equipment whenever valid substitutes exist.'] : [],
      preferences.mobilityBias ? ['Mobility work was increased to better match your request.'] : [],
    ),
    progressionAdvice: progressionAdvice(level),
    restDayActivities: ['Light walking (20–30 min)', 'Yoga or gentle stretching', 'Swimming (leisure)', 'Foam rolling & mobility work'],
  };
}

function labelLabel(days: number): number { return days; }

function objective_tip(objective: string): string {
  const tips: Record<string, string> = {
    lose_weight: 'Cardio is integrated to maximize caloric expenditure while resistance training preserves muscle mass.',
    gain_muscle: 'Progressive overload and compound movements are prioritised to maximise muscle hypertrophy.',
    improve_endurance: 'Cardiovascular intervals are woven throughout to build aerobic capacity.',
    improve_flexibility: 'Dynamic warm-ups and extensive cool-downs promote joint health and range of motion.',
    maintain_weight: 'Balanced mix of strength and cardio keeps you fit without excessive fatigue.',
    general_fitness: 'Well-rounded programming builds strength, endurance, and mobility simultaneously.',
    athletic_performance: 'Power, speed, and strength are emphasised for peak athletic output.',
  };
  return tips[objective] || '';
}

function workoutTips(objective: string, level: FitnessLevel): string[] {
  const base = [
    'Warm up properly before every session — never skip it.',
    'Focus on form over weight. Quality reps beat sloppy heavy reps every time.',
    'Stay hydrated: drink at least 500 ml of water before training.',
    'Track your workouts to monitor progressive overload week over week.',
    'Sleep 7–9 hours — recovery happens during sleep, not during training.',
  ];
  const extra: Record<string, string> = {
    lose_weight: 'Add 10 min of walking after meals on rest days to boost NEAT.',
    gain_muscle: 'Eat within 45 min of training. Prioritise protein in your post-workout meal.',
    improve_endurance: 'Do not neglect slow, long cardio sessions alongside intervals — both build different aerobic systems.',
    improve_flexibility: 'Hold stretches for at least 30 seconds and breathe deeply into the stretch.',
    athletic_performance: 'Incorporate plyometrics progressively to build explosive power safely.',
  };
  if (extra[objective]) base.push(extra[objective]);
  if (level === 'beginner') base.push('Take an extra rest day if you feel very sore — adaptation takes time.');
  return base;
}

function progressionAdvice(level: FitnessLevel): string {
  const advice: Record<FitnessLevel, string> = {
    beginner: 'Add 1–2 reps per set each week. Once you hit the top of your rep range consistently for 2 consecutive weeks, increase weight by 2.5–5 kg.',
    intermediate: 'Aim to increase load by 2.5 kg every 1–2 weeks on major lifts. Deload every 4th week by reducing volume by 40%.',
    advanced: 'Use periodisation — alternate hypertrophy (8–12 reps), strength (3–6 reps), and deload blocks. Track every set and aim for small PRs monthly.',
  };
  return advice[level];
}

// ─── Protein diversity helpers ────────────────────────────────────────────────

/** Extract a short "category" keyword from a protein food name (e.g. "Chicken breast (180g)" → "chicken") */
function proteinCategory(name: string): string {
  const lower = name.toLowerCase();
  const keywords = [
    'chicken', 'turkey', 'salmon', 'tuna', 'beef', 'pork', 'lamb', 'cod',
    'tilapia', 'prawns', 'shrimp', 'duck', 'bison', 'sea bass', 'mussels',
    'egg', 'tofu', 'tempeh', 'lentil', 'chickpea', 'bean', 'seitan',
    'halloumi', 'paneer', 'cottage', 'ricotta', 'yogurt', 'edamame',
  ];
  return keywords.find(k => lower.includes(k)) || lower.split(/[\s(]/)[0];
}

/**
 * Build an array of `count` proteins from `pool` where:
 *  - No single category appears more than 2 times in the result
 *  - If `avoidSameDay` is provided, the protein at index i won't share a
 *    category with avoidSameDay[i] (prevents same protein at lunch & dinner)
 */
function pickDiverseProteins(pool: string[], count: number, avoidSameDay?: string[]): string[] {
  const shuffled = shuffle(pool);
  const result: string[] = [];
  const catCount: Record<string, number> = {};

  // Keep cycling through the shuffled pool to fill `count` slots
  let attempts = 0;
  while (result.length < count && attempts < count * pool.length) {
    const candidate = shuffled[attempts % shuffled.length];
    const cat = proteinCategory(candidate);
    const idx = result.length;

    // Max 2 of the same category across the week
    if ((catCount[cat] || 0) >= 2) { attempts++; continue; }
    // Don't match the same category as the other meal on the same day
    if (avoidSameDay && avoidSameDay[idx] && proteinCategory(avoidSameDay[idx]) === cat) { attempts++; continue; }

    result.push(candidate);
    catCount[cat] = (catCount[cat] || 0) + 1;
    attempts++;
  }

  // If constraints were too tight, fill remaining slots with whatever is left
  while (result.length < count) {
    result.push(shuffled[result.length % shuffled.length]);
  }

  return result;
}

// ─── Fallback diet plan generator ────────────────────────────────────────────

function generateFallbackDiet(profile: UserProfile) {
  const primary = profile.objectives[0] || 'general_fitness';
  const secondary = profile.objectives[1];
  const calories = targetCalories(profile);
  const macros = calculateMacros(primary, calories);

  const objectiveLabels: Record<string, string> = {
    lose_weight: 'Weight Loss',
    gain_muscle: 'Muscle Building',
    maintain_weight: 'Maintenance',
    improve_endurance: 'Endurance Fuelling',
    improve_flexibility: 'Anti-inflammatory',
    general_fitness: 'Balanced Nutrition',
    athletic_performance: 'Performance Nutrition',
  };
  const label = secondary
    ? `${objectiveLabels[primary] || 'Balanced'} & ${objectiveLabels[secondary] || 'Balanced'}`
    : (objectiveLabels[primary] || 'Balanced');

  return {
    planName: `${label} Nutrition Plan`,
    objective: label,
    dailyCalories: calories,
    macros,
    hydration: `${(Math.round((toKg(profile.weight, profile.weight_unit) * 35) / 100) / 10).toFixed(1)}L per day (approx. 35 ml/kg body weight)`,
    weeklyMeals: buildWeeklyMealPlan(calories, macros, profile.dietary_restrictions, primary, profile.days_per_week),
    shoppingList: buildShoppingList(primary, profile.dietary_restrictions),
    supplements: buildSupplementList(primary),
    foodsToAvoid: foodsToAvoid(primary),
    mealPrepGuide: mealPrepGuide(primary),
    tips: dietTips(primary, profile.fitness_level),
  };
}

function calculateMacros(objective: string, calories: number) {
  const splits: Record<string, { p: number; c: number; f: number }> = {
    lose_weight:          { p: 0.40, c: 0.30, f: 0.30 },
    gain_muscle:          { p: 0.30, c: 0.50, f: 0.20 },
    maintain_weight:      { p: 0.30, c: 0.40, f: 0.30 },
    improve_endurance:    { p: 0.20, c: 0.60, f: 0.20 },
    improve_flexibility:  { p: 0.25, c: 0.45, f: 0.30 },
    general_fitness:      { p: 0.30, c: 0.40, f: 0.30 },
    athletic_performance: { p: 0.25, c: 0.55, f: 0.20 },
  };
  const s = splits[objective] || splits.general_fitness;
  return {
    protein: Math.round((calories * s.p) / 4),
    carbs:   Math.round((calories * s.c) / 4),
    fats:    Math.round((calories * s.f) / 9),
    fiber:   Math.round(calories / 100),
  };
}

function buildWeeklyMealPlan(
  calories: number,
  macros: { protein: number; carbs: number; fats: number; fiber: number },
  restrictions: string[],
  objective: string,
  daysPerWeek: number
) {
  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const trainingDayIndices = new Set(spreadTrainingDays(daysPerWeek));
  const isVegan = restrictions.includes('vegan');
  const isVegetarian = restrictions.includes('vegetarian') || isVegan;
  const isGlutenFree = restrictions.includes('gluten_free');
  const isKeto = restrictions.includes('keto');

  // Extended food pools (7+ options each so every day can be different)
  const breakfastProteins = isVegan
    ? ['Tofu scramble (150g)', 'Silken tofu smoothie bowl', 'Tempeh (100g)', 'Chickpea omelette', 'Chia pudding (150g)', 'Hemp seed porridge', 'Black bean breakfast bowl']
    : isVegetarian
    ? ['Eggs (3 whole)', 'Greek yogurt (200g)', 'Cottage cheese (150g)', 'Egg whites (5)', 'Ricotta (150g)', 'Protein pancakes (2)', 'Scrambled eggs with feta']
    : ['Eggs (3 whole)', 'Turkey bacon (3 slices)', 'Cottage cheese (150g)', 'Smoked salmon (80g)', 'Beef sausage (2 links)', 'Egg white omelette', 'Greek yogurt (200g)'];

  const lunchProteins = isVegan
    ? ['Chickpeas (150g)', 'Lentils (150g cooked)', 'Tempeh (150g)', 'Edamame (150g)', 'Black beans (150g)', 'Tofu stir-fry (170g)', 'White beans (150g)']
    : isVegetarian
    ? ['Greek yogurt (200g)', 'Cottage cheese (200g)', 'Lentils (150g cooked)', 'Halloumi (100g)', 'Egg salad (3 eggs)', 'Paneer (120g)', 'Chickpea salad (150g)']
    : ['Chicken breast (180g)', 'Canned tuna (150g)', 'Lean beef mince (150g)', 'Prawns (150g)', 'Pork tenderloin (150g)', 'Tilapia fillet (180g)', 'Egg salad (4 eggs)', 'Duck breast (150g)', 'Chickpea & lentil bowl (200g)'];

  const dinnerProteins = isVegan
    ? ['Lentils (150g cooked)', 'Tempeh (150g)', 'Tofu (150g)', 'Chickpeas (150g)', 'Black bean burger', 'Seitan stir-fry (150g)', 'Red lentil dal (200g)']
    : isVegetarian
    ? ['Cottage cheese (200g)', 'Lentils (150g cooked)', 'Halloumi (100g)', 'Chickpea curry', 'Mushroom & bean stew', 'Egg frittata', 'Paneer tikka (120g)']
    : ['Salmon fillet (200g)', 'Ground turkey (180g)', 'Lean beef steak (180g)', 'Cod fillet (200g)', 'Lamb chop (150g)', 'Sea bass (180g)', 'Pork chops (180g)', 'Mussels & clams (200g)', 'Bison steak (180g)'];

  const breakfastCarbs = isGlutenFree
    ? ['Gluten-free oats (80g)', 'Buckwheat porridge (80g)', 'Rice porridge (80g)', 'Quinoa flakes (70g)', 'Amaranth porridge (70g)', 'Sweet potato hash', 'Millet porridge (70g)']
    : ['Rolled oats (80g)', 'Overnight oats (80g)', 'Whole grain porridge (80g)', 'Whole grain toast (2 slices)', 'Muesli (70g)', 'Wholemeal English muffin', 'Granola (60g)'];

  const lunchCarbs = ['Brown rice (80g dry)', 'Quinoa (80g dry)', 'Bulgur wheat (80g dry)', 'Farro (80g dry)', 'Couscous (80g dry)', 'Whole wheat pasta (80g dry)', 'Pearl barley (80g dry)'];

  const dinnerCarbs = ['Sweet potato (200g)', 'Baby potatoes (200g)', 'Butternut squash (200g)', 'Parsnips (200g)', 'Baked potato (200g)', 'Mashed cauliflower (250g)', 'Roasted beets (200g)'];

  const snackCarbs = isGlutenFree
    ? ['Rice cakes (3)', 'Corn thins (3)', 'GF crackers (30g)', 'Fruit salad (150g)', 'Sweet potato bites', 'Popcorn (30g)', 'Trail mix (30g)']
    : ['Whole grain bread (2 slices)', 'Rye crackers (3)', 'Oat bar (1)', 'Fruit salad (150g)', 'Wholegrain wrap', 'Popcorn (30g)', 'Trail mix (30g)'];

  const vegetables = [
    'Mixed vegetables (broccoli, peppers, spinach)',
    'Roasted zucchini & bell pepper',
    'Steamed asparagus & green beans',
    'Sautéed kale & mushrooms',
    'Grilled eggplant & tomatoes',
    'Stir-fried bok choy & snap peas',
    'Roasted Brussels sprouts & carrots',
  ];

  const dinnerVeggies = [
    'Steamed broccoli & green beans',
    'Roasted Mediterranean vegetables',
    'Sautéed spinach & garlic',
    'Grilled asparagus',
    'Roasted cauliflower & peppers',
    'Steamed sugar snap peas & carrots',
    'Braised cabbage & leeks',
  ];

  const snackFoods = isVegan
    ? ['Almond butter (15g)', 'Hummus (60g)', 'Cashew butter (15g)', 'Edamame pods (80g)', 'Mixed seeds (20g)', 'Tahini dip (20g)', 'Coconut yogurt (100g)']
    : ['Greek yogurt (low-fat) (150g)', 'Hummus (60g)', 'String cheese (1)', 'Hard-boiled egg (1)', 'Cottage cheese (100g)', 'Turkey slices (50g)', 'Skyr (100g)'];

  const snackFruits = ['Apple', 'Banana', 'Orange', 'Pear', 'Berries (100g)', 'Kiwi (2)', 'Peach'];

  const mealPrepTips = {
    breakfast: [
      objective === 'gain_muscle' ? 'Make overnight oats the night before and add protein powder in the morning for extra protein.' : 'Batch-cook egg muffins on Sunday for grab-and-go breakfasts all week.',
      'Prepare smoothie bags (frozen fruit + greens) for quick morning blends.',
      'Cook a large frittata on Sunday, slice and reheat through the week.',
      'Pre-mix dry oat jars with toppings — just add liquid in the morning.',
      'Freeze banana slices for quick smoothie prep.',
      'Prep chia pudding jars for 3 days at once.',
      'Boil eggs in bulk — they keep 5 days in the fridge.',
    ],
    snack: [
      'Pre-portion nuts and seeds into small containers at the start of the week.',
      'Cut veggie sticks and store in water-filled containers for crunch all week.',
      'Blend a large batch of hummus on Sunday.',
      'Make energy balls in bulk and freeze them.',
      'Pre-slice fruits and store in airtight containers.',
      'Portion trail mix into daily bags.',
      'Prep yogurt parfait jars the night before.',
    ],
    lunch: [
      'Cook a big batch of rice and grill multiple portions of protein on Sunday to assemble quick lunches.',
      'Roast a large tray of vegetables at the start of the week.',
      'Cook two different grains (rice + quinoa) and alternate through the week.',
      'Marinate proteins Sunday night for Monday & Tuesday.',
      'Make a large salad base and portion into containers.',
      'Prep grain bowls in mason jars — dressing at the bottom.',
      'Grill extra protein at dinner and save for tomorrow\'s lunch.',
    ],
    preWorkout: [
      'Eat this 60–90 minutes before your workout for optimal energy.',
      'Have this ready to grab before heading to the gym.',
      'Eat this with a glass of water 60 min before training.',
      'Time this snack 1 hour before exercise for best energy.',
      'Prep this the night before for a quick pre-gym grab.',
      'Keep these ingredients at your desk for an easy pre-workout bite.',
      'This works best eaten 45–90 min before your session.',
    ],
    dinner: [
      'Roast a large tray of sweet potatoes and vegetables at the start of the week.',
      'Double your dinner recipe and freeze half for later in the week.',
      'Use a slow cooker — prep ingredients in the morning, dinner is ready by evening.',
      'Make stir-fry sauce in bulk and store in the fridge.',
      'Prep all dinner vegetables on Sunday so cooking is just assembly.',
      'Cook grains in bulk on the weekend — reheat portions each evening.',
      'Marinate tomorrow\'s protein tonight for richer flavour.',
    ],
  };

  // Shuffle all pools to ensure variety across regenerations
  const shuffledBreakfastProteins = shuffle([...breakfastProteins]);
  // Pick 7 unique proteins for lunch and 7 for dinner, ensuring no protein category
  // appears in both lunch and dinner on the same day, and max 2 times per week per pool
  const shuffledLunchProteins = pickDiverseProteins([...lunchProteins], 7);
  const shuffledDinnerProteins = pickDiverseProteins([...dinnerProteins], 7, shuffledLunchProteins);
  const shuffledBreakfastCarbs = shuffle([...breakfastCarbs]);
  const shuffledLunchCarbs = shuffle(isGlutenFree ? lunchCarbs.filter(c => !c.includes('wheat') && !c.includes('Bulgur') && !c.includes('Farro') && !c.includes('Couscous') && !c.includes('barley')) : [...lunchCarbs]);
  const shuffledDinnerCarbs = shuffle([...dinnerCarbs]);
  const shuffledSnackCarbs = shuffle([...snackCarbs]);
  const shuffledVegetables = shuffle([...vegetables]);
  const shuffledDinnerVeggies = shuffle([...dinnerVeggies]);
  const shuffledSnackFoods = shuffle([...snackFoods]);
  const shuffledSnackFruits = shuffle([...snackFruits]);

  // If keto, reduce carb portions significantly
  // On training days: 5 meals (25% breakfast, 10% snack1, 30% lunch, 10% pre-workout, 25% dinner)
  // On rest days: 4 meals, redistribute pre-workout calories to other meals (27% breakfast, 12% snack, 33% lunch, 28% dinner)
  const trainingBreakfastCal = Math.round(calories * 0.25);
  const trainingSnack1Cal = Math.round(calories * 0.10);
  const trainingLunchCal = Math.round(calories * 0.30);
  const trainingSnack2Cal = Math.round(calories * 0.10);
  const trainingDinnerCal = Math.round(calories * 0.25);

  const restBreakfastCal = Math.round(calories * 0.27);
  const restSnack1Cal = Math.round(calories * 0.12);
  const restLunchCal = Math.round(calories * 0.33);
  const restDinnerCal = Math.round(calories * 0.28);

  return dayNames.map((dayName, i) => {
    const isTrainingDay = trainingDayIndices.has(i);
    const breakfastCal = isTrainingDay ? trainingBreakfastCal : restBreakfastCal;
    const snack1Cal = isTrainingDay ? trainingSnack1Cal : restSnack1Cal;
    const lunchCal = isTrainingDay ? trainingLunchCal : restLunchCal;
    const dinnerCal = isTrainingDay ? trainingDinnerCal : restDinnerCal;

    const meals = [
      {
        name: 'Breakfast',
        time: '7:00 – 8:00 AM',
        targetCalories: breakfastCal,
        foods: [
          { name: shuffledBreakfastCarbs[i % shuffledBreakfastCarbs.length], portion: '80g', calories: isKeto ? 100 : 300, protein: 11, carbs: isKeto ? 8 : 55, fats: isKeto ? 6 : 5, benefits: 'Slow-release energy, beta-glucan for gut health' },
          { name: shuffledBreakfastProteins[i % shuffledBreakfastProteins.length], portion: 'as listed', calories: Math.round(breakfastCal * 0.40), protein: Math.round(macros.protein * 0.25), carbs: 2, fats: 8, benefits: 'High-quality protein to kickstart muscle protein synthesis' },
          { name: shuffledSnackFruits[i % shuffledSnackFruits.length], portion: '1 medium', calories: 90, protein: 1, carbs: 23, fats: 0, benefits: 'Natural vitamins and quick energy' },
        ],
        alternatives: ['Smoothie bowl with protein powder', 'Whole grain toast with avocado & eggs'],
        prepTime: '10 min',
        mealPrepTip: mealPrepTips.breakfast[i % mealPrepTips.breakfast.length],
      },
      {
        name: 'Morning Snack',
        time: '10:00 – 10:30 AM',
        targetCalories: snack1Cal,
        foods: [
          { name: shuffledSnackFruits[(i + 3) % shuffledSnackFruits.length], portion: '1 medium', calories: 80, protein: 0, carbs: 21, fats: 0, benefits: 'Fibre and antioxidants, keeps you full until lunch' },
          { name: shuffledSnackFoods[i % shuffledSnackFoods.length], portion: isVegan ? '15g' : '150g', calories: Math.round(snack1Cal * 0.6), protein: isVegan ? 3 : 15, carbs: isVegan ? 2 : 9, fats: isVegan ? 9 : 2, benefits: isVegan ? 'Healthy fats and protein' : 'Probiotics + high protein for appetite control' },
        ],
        alternatives: ['Handful of mixed nuts', 'Rice crackers with hummus'],
        prepTime: '2 min',
        mealPrepTip: mealPrepTips.snack[i % mealPrepTips.snack.length],
      },
      {
        name: 'Lunch',
        time: '12:30 – 1:30 PM',
        targetCalories: lunchCal,
        foods: [
          { name: shuffledLunchProteins[i % shuffledLunchProteins.length], portion: 'as listed', calories: Math.round(lunchCal * 0.35), protein: Math.round(macros.protein * 0.30), carbs: isVegan ? 22 : 2, fats: isVegan ? 4 : 5, benefits: 'Lean protein for muscle repair and satiety' },
          { name: shuffledLunchCarbs[i % shuffledLunchCarbs.length], portion: '80g dry / ~240g cooked', calories: 280, protein: 6, carbs: isKeto ? 15 : 58, fats: 2, benefits: 'Complex carbs that fuel afternoon energy and training' },
          { name: shuffledVegetables[i % shuffledVegetables.length], portion: '200g', calories: 60, protein: 4, carbs: 10, fats: 1, benefits: 'Vitamins, minerals, and fibre' },
          { name: 'Olive oil (dressing)', portion: '1 tbsp', calories: 120, protein: 0, carbs: 0, fats: 14, benefits: 'Heart-healthy monounsaturated fats' },
        ],
        alternatives: ['Grain bowl with roasted veggies', 'Wrap with lean protein and salad'],
        prepTime: '20 min',
        mealPrepTip: mealPrepTips.lunch[i % mealPrepTips.lunch.length],
      },
    ];

    // Pre-Workout Snack only on training days
    if (isTrainingDay) {
      meals.push({
        name: 'Pre-Workout Snack',
        time: '3:30 – 4:00 PM',
        targetCalories: trainingSnack2Cal,
        foods: [
          { name: shuffledSnackCarbs[i % shuffledSnackCarbs.length], portion: 'as listed', calories: Math.round(trainingSnack2Cal * 0.50), protein: 4, carbs: 24, fats: 2, benefits: 'Fast-digesting carbs for training energy' },
          { name: 'Peanut butter', portion: '1 tbsp', calories: 90, protein: 4, carbs: 3, fats: 8, benefits: 'Sustained energy from healthy fats' },
        ],
        alternatives: ['Banana with protein shake', 'Rice cakes with honey'],
        prepTime: '2 min',
        mealPrepTip: mealPrepTips.preWorkout[i % mealPrepTips.preWorkout.length],
      });
    }

    meals.push({
      name: 'Dinner',
      time: '7:00 – 8:00 PM',
      targetCalories: dinnerCal,
      foods: [
        { name: shuffledDinnerProteins[i % shuffledDinnerProteins.length], portion: 'as listed', calories: Math.round(dinnerCal * 0.40), protein: Math.round(macros.protein * 0.30), carbs: isVegan ? 20 : 0, fats: isVegan ? 5 : 10, benefits: 'High protein, rich in omega-3 or plant-based nutrients to aid overnight recovery' },
        { name: shuffledDinnerCarbs[i % shuffledDinnerCarbs.length], portion: '200g', calories: 160, protein: 3, carbs: isKeto ? 10 : 37, fats: 0, benefits: 'Beta-carotene, fibre, and quality carbohydrates' },
        { name: shuffledDinnerVeggies[i % shuffledDinnerVeggies.length], portion: '200g', calories: 60, protein: 5, carbs: 10, fats: 0, benefits: 'Cruciferous vegetables with anti-inflammatory properties' },
      ],
      alternatives: ['Stir-fry with tofu or chicken', 'Soup with legumes and vegetables'],
      prepTime: '25 min',
      mealPrepTip: mealPrepTips.dinner[i % mealPrepTips.dinner.length],
    });

    return { dayName, meals };
  });
}

function buildShoppingList(objective: string, restrictions: string[]) {
  const isVegan = restrictions.includes('vegan');
  const isVegetarian = restrictions.includes('vegetarian') || isVegan;
  const isGlutenFree = restrictions.includes('gluten_free');

  return {
    proteins: isVegan
      ? ['Tofu', 'Tempeh', 'Edamame', 'Chickpeas', 'Black beans', 'Lentils', 'Protein powder (plant-based)']
      : isVegetarian
      ? ['Eggs', 'Greek yogurt', 'Cottage cheese', 'Lentils', 'Chickpeas', 'Protein powder']
      : ['Chicken breast', 'Salmon', 'Eggs', 'Ground turkey', 'Lean beef', 'Cod or tilapia', 'Pork tenderloin', 'Prawns', 'Lamb'],
    carbohydrates: isGlutenFree
      ? ['Gluten-free oats', 'Brown rice', 'Sweet potato', 'Rice cakes', 'Quinoa']
      : ['Rolled oats', 'Brown rice', 'Whole grain bread', 'Sweet potato', 'Quinoa', 'Whole wheat pasta'],
    vegetables: ['Broccoli', 'Spinach', 'Bell peppers', 'Zucchini', 'Cucumber', 'Cherry tomatoes', 'Kale', 'Green beans'],
    fruits: ['Banana', 'Blueberries', 'Apple', 'Orange', 'Mango (frozen)'],
    healthyFats: ['Avocado', 'Olive oil (extra virgin)', 'Almonds', 'Walnuts', 'Peanut butter (natural)', 'Chia seeds'],
    other: ['Garlic', 'Ginger', 'Herbs & spices', 'Soy sauce (low sodium)', 'Coconut aminos', 'Apple cider vinegar'],
  };
}

function buildSupplementList(objective: string) {
  const base = [
    { name: 'Whey / Plant Protein Powder', purpose: 'Hit daily protein targets conveniently', timing: 'Post-workout or between meals', optional: true },
    { name: 'Vitamin D3 (1000–2000 IU)', purpose: 'Supports immune function, bone health, and mood', timing: 'Morning with food', optional: true },
    { name: 'Omega-3 Fish Oil (or Algae oil)', purpose: 'Anti-inflammatory, heart health, joint recovery', timing: 'With a meal', optional: true },
  ];
  if (objective === 'gain_muscle' || objective === 'athletic_performance') {
    base.push({ name: 'Creatine Monohydrate (5g)', purpose: 'Increases strength and power output', timing: 'Daily, timing is flexible', optional: true });
  }
  if (objective === 'improve_endurance') {
    base.push({ name: 'Electrolyte mix', purpose: 'Replace sodium, potassium, magnesium lost in sweat', timing: 'During long workouts (>60 min)', optional: true });
  }
  return base;
}

function foodsToAvoid(objective: string): string[] {
  const base = [
    'Sugary drinks (soda, energy drinks, fruit juices)',
    'Ultra-processed snacks (chips, cookies, fast food)',
    'Trans fats and partially hydrogenated oils',
    'Excessive alcohol',
  ];
  if (objective === 'lose_weight') base.push('High-calorie condiments (mayo, creamy sauces)', 'White bread and refined carbs');
  if (objective === 'gain_muscle') base.push('Skipping meals — caloric surplus requires consistent eating');
  if (objective === 'improve_endurance') base.push('High-fat meals immediately before training');
  return base;
}

function mealPrepGuide(objective: string): string {
  return `Dedicate 1–2 hours on Sunday evening to batch cooking. Cook a large pot of grains (rice, quinoa), roast a sheet pan of vegetables, and portion out proteins for 3–4 days. Store in glass containers for easy grab-and-go meals. ${objective === 'gain_muscle' ? 'Prepare 2–3 extra high-protein snacks to hit your caloric surplus without stress.' : objective === 'lose_weight' ? 'Pre-portioning snacks removes decision fatigue and prevents overeating.' : ''}`;
}

function dietTips(objective: string, fitnessLevel: string): string[] {
  const base = [
    'Never skip breakfast — it sets your metabolic tone for the day.',
    'Eat protein at every meal to maintain muscle mass and promote satiety.',
    'Load up on vegetables — they are nutrient-dense and low in calories.',
    'Eat slowly and mindfully — it takes 20 minutes for your brain to register fullness.',
    'Plan your meals in advance to avoid impulse eating.',
  ];
  if (objective === 'lose_weight') base.push('Use a smaller plate to help control portion sizes visually.');
  if (objective === 'gain_muscle') base.push('Do not fear carbs — they fuel your training and glycogen replenishment.');
  if (objective === 'improve_endurance') base.push('Carb-load slightly the evening before long sessions (add extra rice or oats).');
  return base;
}

// ─── OpenAI-powered generation ────────────────────────────────────────────────

async function generateWithOpenAI(systemPrompt: string, userPrompt: string): Promise<unknown | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === 'your-groq-api-key-here') return null;

  try {
    const client = new OpenAI({
      apiKey,
      baseURL: 'https://api.groq.com/openai/v1',
    });
    const response = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
      max_tokens: 16384,
    });

    const content = response.choices[0]?.message?.content;

    if (!content) return null;
    return JSON.parse(content);
  } catch (err) {
    console.error('Groq error, falling back:', err);
    return null;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function generateWorkoutPlan(profile: UserProfile): Promise<unknown> {
  const hasStructuredWorkoutDays = parseStructuredWorkoutDays(profile.workout_notes).length > 0;
  if (hasStructuredWorkoutDays) {
    return generateFallbackWorkout(profile);
  }

  const systemPrompt = `You are an expert certified personal trainer. Generate a highly personalised, detailed workout plan as a JSON object. Treat the user's additional workout instructions as hard constraints whenever they describe preferences, limitations, exclusions, equipment constraints, or style preferences. Do not ignore those instructions. Return ONLY valid JSON with this exact structure: { "planName": string, "objective": string, "daysPerWeek": number, "estimatedDuration": string, "overview": string, "weeklySchedule": [{ "dayName": string, "focus": string, "warmup": string[], "exercises": [{ "name": string, "sets": number, "reps": string, "rest": string, "instructions": string, "musclesWorked": string[], "difficulty": string, "equipment": string }], "cooldown": string[], "estimatedDuration": string, "caloriesBurned": number }], "generalTips": string[], "progressionAdvice": string, "restDayActivities": string[] }`;

  const muscleGroupsInfo = profile.muscle_groups?.length
    ? `Focus on these muscle groups: ${profile.muscle_groups.join(', ')}, with ${profile.muscle_groups_per_day || 2} muscle group(s) per session.`
    : 'Train all major muscle groups with balanced volume.';

  const objectivesInfo = profile.objectives.length > 1
    ? `Primary objectives: ${profile.objectives[0]} and ${profile.objectives[1]}.`
    : `Objective: ${profile.objectives[0] || 'general_fitness'}.`;

  const durationInfo = profile.session_duration_min
    ? `Keep each session within ${profile.session_duration_min} minutes.`
    : '';

  const preferredDaysInfo = profile.preferred_workout_days?.length
    ? `Use this exact training-day order for the weekly schedule day names: ${profile.preferred_workout_days.join(', ')}.`
    : '';

  const notesInfo = profile.workout_notes?.trim()
    ? `Additional user instructions: ${profile.workout_notes.trim()}`
    : '';

  const userPrompt = `Create a ${profile.days_per_week}-day per week workout plan for: Name: ${profile.name || 'User'}, Age: ${profile.age}, Gender: ${profile.gender}, Weight: ${profile.weight}${profile.weight_unit}, Height: ${profile.height}${profile.height_unit}, ${objectivesInfo} ${durationInfo} Fitness Level: ${profile.fitness_level}, Activity Level: ${profile.activity_level}. ${muscleGroupsInfo} ${preferredDaysInfo} ${notesInfo} Make it detailed, realistic, and progressive.`;

  const aiResult = await generateWithOpenAI(systemPrompt, userPrompt);
  return aiResult ?? generateFallbackWorkout(profile);
}

export async function generateDietPlan(profile: UserProfile): Promise<unknown> {
  const restrictions = profile.dietary_restrictions?.join(', ') || 'none';

  // Determine which days are training days (spread evenly across the week)
  const trainingDayIndices = spreadTrainingDays(profile.days_per_week);
  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const trainingDayNames = trainingDayIndices.map(i => dayNames[i]);
  const restDayNames = dayNames.filter(d => !trainingDayNames.includes(d));

  const systemPrompt = `You are an expert registered dietitian and nutritionist. Generate a detailed, personalised 7-day (Monday to Sunday) nutrition plan as a JSON object. IMPORTANT: This is a FULL WEEK meal plan — every single day of the week must have meals, not just training days. Each day should have different meals for variety. Training days (${trainingDayNames.join(', ')}) should have 5 meals: Breakfast, Morning Snack, Lunch, Pre-Workout Snack, Dinner. Rest days (${restDayNames.join(', ')}) should have 4 meals: Breakfast, Morning Snack, Lunch, Dinner (no Pre-Workout Snack). Return ONLY valid JSON with this exact structure: { "planName": string, "objective": string, "dailyCalories": number, "macros": { "protein": number, "carbs": number, "fats": number, "fiber": number }, "hydration": string, "weeklyMeals": [{ "dayName": string, "meals": [{ "name": string, "time": string, "targetCalories": number, "foods": [{ "name": string, "portion": string, "calories": number, "protein": number, "carbs": number, "fats": number, "benefits": string }], "alternatives": string[], "prepTime": string, "mealPrepTip": string }] }], "shoppingList": { "proteins": string[], "carbohydrates": string[], "vegetables": string[], "fruits": string[], "healthyFats": string[], "other": string[] }, "supplements": [{ "name": string, "purpose": string, "timing": string, "optional": boolean }], "foodsToAvoid": string[], "mealPrepGuide": string, "tips": string[] }. The weeklyMeals array MUST contain exactly 7 objects. CRITICAL VARIETY RULES: 1) Do NOT default to chicken, turkey and salmon for every meal — use a WIDE range of protein sources including: eggs, tofu, legumes (lentils, chickpeas, black beans), white fish (cod, tilapia, sea bass), red meat (beef, lamb, bison), pork (tenderloin, chops), shellfish (prawns, mussels), duck, and game meats. 2) No single protein source (e.g. chicken) should appear in lunch or dinner more than 2 times across the entire week. 3) The same protein must NOT appear in both lunch and dinner on the same day. 4) Vary carb sources, cooking methods, and cuisines (Mediterranean, Asian, Latin American, etc.) across days.`;

  const objectivesInfo = profile.objectives.length > 1
    ? `Primary objectives: ${profile.objectives[0]} and ${profile.objectives[1]}.`
    : `Objective: ${profile.objectives[0] || 'general_fitness'}.`;

  const userPrompt = `Create a full 7-day nutrition plan (Monday to Sunday) for: Age: ${profile.age}, Gender: ${profile.gender}, Weight: ${profile.weight}${profile.weight_unit}, Height: ${profile.height}${profile.height_unit}, ${objectivesInfo} Activity Level: ${profile.activity_level}, Dietary Restrictions: ${restrictions}. They train ${profile.days_per_week} days per week (${trainingDayNames.join(', ')}). Include a Pre-Workout Snack ONLY on training days. Rest days (${restDayNames.join(', ')}) get 4 meals instead of 5. Calculate precise calorie targets and macro splits. Make each day unique with different food choices. IMPORTANT: Use at least 6 different protein sources across the week for lunch and dinner combined. Do NOT repeat chicken, turkey or salmon more than twice total. Include proteins like eggs, legumes, white fish, red meat, pork and shellfish for real variety.`;

  const aiResult = await generateWithOpenAI(systemPrompt, userPrompt);

  // Validate AI result has all 7 days
  if (aiResult && typeof aiResult === 'object' && 'weeklyMeals' in (aiResult as Record<string, unknown>)) {
    const wm = (aiResult as { weeklyMeals: unknown[] }).weeklyMeals;
    if (Array.isArray(wm) && wm.length === 7) return aiResult;
    console.warn(`AI returned ${Array.isArray(wm) ? wm.length : 0} days instead of 7, using fallback`);
  }

  return generateFallbackDiet(profile);
}

/** Spread N training days evenly across a 7-day week, returning 0-indexed day indices */
function spreadTrainingDays(daysPerWeek: number): number[] {
  const n = Math.min(Math.max(daysPerWeek, 1), 7);
  if (n === 7) return [0, 1, 2, 3, 4, 5, 6];
  // Common patterns
  const patterns: Record<number, number[]> = {
    1: [0],                      // Mon
    2: [0, 3],                   // Mon, Thu
    3: [0, 2, 4],                // Mon, Wed, Fri
    4: [0, 1, 3, 4],             // Mon, Tue, Thu, Fri
    5: [0, 1, 2, 3, 4],          // Mon–Fri
    6: [0, 1, 2, 3, 4, 5],      // Mon–Sat
  };
  return patterns[n] || patterns[3];
}

// ─── Calisthenics exercise database ──────────────────────────────────────────

const calisthenicsDB = {
  push: {
    beginner: [
      { name: 'Wall Push-ups', sets: 3, reps: '15-20', rest: '45s', equipment: 'None', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'Face a wall with hands at shoulder height. Bend elbows to touch chest to wall, then push back.', easierVariation: 'Stand further from wall to reduce load', harderVariation: 'Incline push-ups with hands on a chair', difficulty: 'beginner' },
      { name: 'Knee Push-ups', sets: 3, reps: '10-15', rest: '60s', equipment: 'None', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'On knees and hands. Keep a straight line from knees to head. Lower chest and press back up.', easierVariation: 'Wall push-ups', harderVariation: 'Full push-ups', difficulty: 'beginner' },
      { name: 'Incline Push-ups', sets: 3, reps: '10-15', rest: '60s', equipment: 'Chair or bench', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'Hands on a raised surface. Perform a push-up at an angle. The higher the surface, the easier.', easierVariation: 'Use a higher surface', harderVariation: 'Full push-ups on the floor', difficulty: 'beginner' },
    ],
    intermediate: [
      { name: 'Push-ups', sets: 4, reps: '10-20', rest: '60s', equipment: 'None', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'Hands shoulder-width in plank. Lower chest to floor, then press back up extending arms fully. Keep core tight.', easierVariation: 'Incline or knee push-ups', harderVariation: 'Diamond or archer push-ups', difficulty: 'intermediate' },
      { name: 'Diamond Push-ups', sets: 3, reps: '8-12', rest: '60s', equipment: 'None', musclesWorked: ['Inner Chest', 'Triceps'], instructions: 'Form a diamond with hands under chest. Press up keeping elbows tracking close to body throughout.', easierVariation: 'Regular push-ups', harderVariation: 'Weighted or pseudo planche push-ups', difficulty: 'intermediate' },
      { name: 'Pike Push-ups', sets: 3, reps: '8-12', rest: '75s', equipment: 'None', musclesWorked: ['Shoulders', 'Triceps', 'Upper Chest'], instructions: 'Inverted V position with hips high. Bend elbows to lower head toward floor, then press back up.', easierVariation: 'Regular push-ups', harderVariation: 'Elevated pike push-ups (feet on chair)', difficulty: 'intermediate' },
      { name: 'Bench Dips', sets: 3, reps: '10-15', rest: '60s', equipment: 'Chair or bench', musclesWorked: ['Triceps', 'Chest', 'Shoulders'], instructions: 'Hands on bench behind you, legs extended. Lower hips bending elbows to ~90°, then push back up.', easierVariation: 'Bend knees to reduce load', harderVariation: 'Elevate feet on another chair', difficulty: 'intermediate' },
    ],
    advanced: [
      { name: 'Archer Push-ups', sets: 4, reps: '6-10 each side', rest: '90s', equipment: 'None', musclesWorked: ['Chest', 'Triceps', 'Shoulders'], instructions: 'Wide push-up position. Shift weight to one side while the other arm extends straight. Alternate sides each rep.', easierVariation: 'Wide push-ups with a weight shift', harderVariation: 'One-arm push-up negatives', difficulty: 'advanced' },
      { name: 'Pseudo Planche Push-ups', sets: 3, reps: '6-10', rest: '90s', equipment: 'None', musclesWorked: ['Chest', 'Shoulders', 'Wrists'], instructions: 'Push-up with hands rotated outward and body leaned forward over hands. Press while maintaining the lean.', easierVariation: 'Regular push-ups with a slight forward lean', harderVariation: 'Planche lean push-ups', difficulty: 'advanced' },
      { name: 'Handstand Push-up Negatives', sets: 3, reps: '5-7', rest: '120s', equipment: 'Wall', musclesWorked: ['Shoulders', 'Triceps', 'Core'], instructions: 'Kick into handstand against wall. Slowly lower head to floor in 5-8 seconds, then kick back up.', easierVariation: 'Elevated pike push-ups', harderVariation: 'Full handstand push-ups', difficulty: 'advanced' },
    ],
  },
  pull: {
    beginner: [
      { name: 'Dead Hang', sets: 3, reps: '20-30s', rest: '60s', equipment: 'Pull-up bar', musclesWorked: ['Grip', 'Lats', 'Shoulders'], instructions: 'Hang from bar with full arm extension. Engage shoulder blades slightly downward. Build grip strength and shoulder health.', easierVariation: 'Reduce hang duration', harderVariation: 'Scapular pull-ups', difficulty: 'beginner' },
      { name: 'Australian Rows', sets: 3, reps: '8-12', rest: '60s', equipment: 'Table or low bar', musclesWorked: ['Back', 'Biceps', 'Rear Delts'], instructions: 'Hang under a table or low bar, body straight. Pull chest to bar keeping body rigid like a plank.', easierVariation: 'Bend knees to reduce load', harderVariation: 'Elevate feet on a chair', difficulty: 'beginner' },
      { name: 'Scapular Pull-ups', sets: 3, reps: '10-15', rest: '60s', equipment: 'Pull-up bar', musclesWorked: ['Lats', 'Rhomboids', 'Lower Traps'], instructions: 'Dead hang from bar. Without bending arms, depress and retract shoulder blades to rise slightly. Control descent.', easierVariation: 'Dead hang practice', harderVariation: 'Negative pull-ups', difficulty: 'beginner' },
    ],
    intermediate: [
      { name: 'Pull-ups', sets: 4, reps: '5-10', rest: '90s', equipment: 'Pull-up bar', musclesWorked: ['Lats', 'Biceps', 'Rear Delts'], instructions: 'Hang pronated shoulder-width. Pull until chin clears bar. Lower with complete control to full extension.', easierVariation: 'Negative pull-ups or Australian rows', harderVariation: 'Weighted or archer pull-ups', difficulty: 'intermediate' },
      { name: 'Chin-ups', sets: 3, reps: '5-10', rest: '90s', equipment: 'Pull-up bar', musclesWorked: ['Biceps', 'Lats', 'Core'], instructions: 'Hang with supinated (palms facing) grip. Pull until chin clears bar. Full extension at bottom.', easierVariation: 'Negative chin-ups', harderVariation: 'L-sit chin-ups', difficulty: 'intermediate' },
      { name: 'Negative Pull-ups', sets: 4, reps: '5-8', rest: '90s', equipment: 'Pull-up bar', musclesWorked: ['Lats', 'Biceps', 'Core'], instructions: 'Jump to top position (chin over bar). Slowly lower yourself in 5 seconds. This builds pull-up strength very effectively.', easierVariation: 'Lower in 3s', harderVariation: 'Lower in 8-10s for greater time under tension', difficulty: 'intermediate' },
    ],
    advanced: [
      { name: 'Weighted Pull-ups', sets: 4, reps: '4-8', rest: '120s', equipment: 'Pull-up bar, weighted backpack', musclesWorked: ['Lats', 'Biceps', 'Rear Delts'], instructions: 'Add weight via backpack. Perform full-range, clean pull-ups with controlled descent.', easierVariation: 'Bodyweight pull-ups', harderVariation: 'L-sit pull-ups or archer pull-ups', difficulty: 'advanced' },
      { name: 'L-sit Pull-ups', sets: 3, reps: '4-8', rest: '120s', equipment: 'Pull-up bar', musclesWorked: ['Lats', 'Biceps', 'Hip Flexors', 'Core'], instructions: 'Hang with legs straight and parallel to floor (L position). Pull to chin-over-bar while holding the L throughout.', easierVariation: 'Tuck pull-ups (knees bent)', harderVariation: 'V-sit pull-ups', difficulty: 'advanced' },
    ],
  },
  legs: {
    beginner: [
      { name: 'Bodyweight Squats', sets: 3, reps: '15-20', rest: '60s', equipment: 'None', musclesWorked: ['Quads', 'Glutes', 'Hamstrings'], instructions: 'Feet shoulder-width, toes slightly out. Lower until thighs are parallel. Drive through heels to standing.', easierVariation: 'Box squat — squat to a chair', harderVariation: 'Jump squats or deficit squats', difficulty: 'beginner' },
      { name: 'Reverse Lunges', sets: 3, reps: '10 each side', rest: '60s', equipment: 'None', musclesWorked: ['Quads', 'Glutes', 'Hamstrings'], instructions: 'Step backward into a lunge. Lower back knee toward floor. Drive through front heel to return.', easierVariation: 'Static side lunge', harderVariation: 'Walking lunges or Bulgarian split squats', difficulty: 'beginner' },
      { name: 'Glute Bridges', sets: 3, reps: '15-20', rest: '45s', equipment: 'None', musclesWorked: ['Glutes', 'Hamstrings', 'Lower Back'], instructions: 'Lie on back, feet flat. Drive hips up, squeeze glutes at top. Hold 1s, lower with control.', easierVariation: 'Place feet further from hips', harderVariation: 'Single-leg glute bridge', difficulty: 'beginner' },
    ],
    intermediate: [
      { name: 'Bulgarian Split Squats', sets: 4, reps: '8-12 each leg', rest: '90s', equipment: 'Chair or bench', musclesWorked: ['Quads', 'Glutes', 'Hamstrings'], instructions: 'Rear foot elevated on bench. Lower until back knee nearly touches floor. Drive through front heel.', easierVariation: 'Regular reverse lunges', harderVariation: 'Add a jump at the top (plyometric split squat)', difficulty: 'intermediate' },
      { name: 'Jump Squats', sets: 3, reps: '10-15', rest: '75s', equipment: 'None', musclesWorked: ['Quads', 'Glutes', 'Calves'], instructions: 'Squat down, then explode upward. Land softly with bent knees and flow immediately into the next rep.', easierVariation: 'Bodyweight squats', harderVariation: 'Depth jumps or broad jumps', difficulty: 'intermediate' },
      { name: 'Single-leg Glute Bridge', sets: 3, reps: '12-15 each leg', rest: '60s', equipment: 'None', musclesWorked: ['Glutes', 'Hamstrings', 'Core'], instructions: 'One foot flat, other leg extended. Drive hips up through planted foot to full extension. Lower slowly.', easierVariation: 'Two-legged glute bridge', harderVariation: 'Elevated single-leg glute bridge (foot on chair)', difficulty: 'intermediate' },
    ],
    advanced: [
      { name: 'Pistol Squat Progressions', sets: 4, reps: '5-8 each leg', rest: '90s', equipment: 'None (or door frame for balance)', musclesWorked: ['Quads', 'Glutes', 'Hamstrings', 'Core'], instructions: 'Extend one leg forward. Lower on standing leg until hip crease is below knee. Stand back up. Keep chest tall.', easierVariation: 'Assisted pistol (hold door frame) or box pistol', harderVariation: 'Weighted pistol squat', difficulty: 'advanced' },
      { name: 'Nordic Hamstring Curls', sets: 3, reps: '4-8', rest: '120s', equipment: 'Partner or anchored feet', musclesWorked: ['Hamstrings', 'Glutes'], instructions: 'Kneel with ankles anchored. Slowly lower body toward floor using hamstrings. Use hands to push back up. One of the most effective hamstring exercises.', easierVariation: 'Lower partway and push back with hands', harderVariation: 'Full Nordic without hands assist', difficulty: 'advanced' },
    ],
  },
  core: {
    beginner: [
      { name: 'Plank', sets: 3, reps: '20-40s', rest: '45s', equipment: 'None', musclesWorked: ['Core', 'Shoulders', 'Glutes'], instructions: 'Forearms and toes on floor. Maintain a rigid straight body — no sagging or raised hips. Breathe steadily.', easierVariation: 'Knee plank', harderVariation: 'Long-lever plank (arms extended further forward)', difficulty: 'beginner' },
      { name: 'Dead Bug', sets: 3, reps: '8 each side', rest: '45s', equipment: 'None', musclesWorked: ['Deep Core', 'Hip Flexors'], instructions: 'Lie on back, arms up, knees at 90°. Slowly lower opposite arm and leg toward floor breathing out. Return and switch.', easierVariation: 'Move only the legs', harderVariation: 'Add a resistance band', difficulty: 'beginner' },
      { name: 'Hollow Body Hold', sets: 3, reps: '20-30s', rest: '45s', equipment: 'None', musclesWorked: ['Full Core', 'Hip Flexors'], instructions: 'Lie on back, press lower back to floor. Extend arms overhead and legs slightly off floor. Hold position without arching.', easierVariation: 'Bend knees to 90°', harderVariation: 'Lower legs closer to the floor', difficulty: 'beginner' },
    ],
    intermediate: [
      { name: 'L-sit Progressions', sets: 3, reps: '5-20s', rest: '60s', equipment: 'Parallel bars or two chairs', musclesWorked: ['Core', 'Hip Flexors', 'Triceps'], instructions: 'Support body on bars/chairs. Lift hips off and hold legs parallel to floor. Start with tuck, progress to straight.', easierVariation: 'Tuck L-sit (knees bent)', harderVariation: 'Full straight-leg L-sit', difficulty: 'intermediate' },
      { name: 'Dragon Flag Negatives', sets: 3, reps: '5-8', rest: '90s', equipment: 'Bench or sturdy surface', musclesWorked: ['Full Core', 'Lats'], instructions: 'Grip bench behind head. Raise body to inclined plank. Slowly lower entire body like a rigid unit. Fight descent.', easierVariation: 'Tuck dragon flag (knees bent)', harderVariation: 'Full dragon flag', difficulty: 'intermediate' },
      { name: 'Hanging Knee Raises', sets: 3, reps: '10-15', rest: '60s', equipment: 'Pull-up bar', musclesWorked: ['Abs', 'Hip Flexors'], instructions: 'Hang from bar. Draw knees to chest in a controlled arc. Lower slowly without swinging.', easierVariation: 'Tuck raises on parallel bars', harderVariation: 'Straight-leg hanging raises', difficulty: 'intermediate' },
    ],
    advanced: [
      { name: 'Hanging Straight Leg Raises', sets: 4, reps: '8-12', rest: '75s', equipment: 'Pull-up bar', musclesWorked: ['Abs', 'Hip Flexors', 'Core'], instructions: 'Hang from bar. Raise straight legs to 90° (or higher). Control the descent fully. Eliminate swing.', easierVariation: 'Hanging knee raises', harderVariation: 'Toes-to-bar', difficulty: 'advanced' },
      { name: 'Dragon Flag', sets: 3, reps: '5-8', rest: '120s', equipment: 'Bench or sturdy surface', musclesWorked: ['Full Core', 'Lats'], instructions: 'Grip bench behind head. Raise and lower entire body in one rigid unit using core strength. Extremely demanding.', easierVariation: 'Dragon flag negatives', harderVariation: 'Dragon flag with slow 5s tempo', difficulty: 'advanced' },
    ],
  },
};

type CalisthenicsGroup = keyof typeof calisthenicsDB;
type CalisthenicsLevel = 'beginner' | 'intermediate' | 'advanced';

function getCalisEx(group: CalisthenicsGroup, level: CalisthenicsLevel, count = 2) {
  const pool = calisthenicsDB[group]?.[level] ?? calisthenicsDB[group]?.['beginner'] ?? [];
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count);
}

function buildCalisthenicsDay(
  dayName: string, focus: string,
  pushGroups: CalisthenicsGroup[], pullGroups: CalisthenicsGroup[], legGroups: CalisthenicsGroup[], coreGroups: CalisthenicsGroup[],
  level: CalisthenicsLevel
) {
  const exList = [
    ...pushGroups.flatMap(g => getCalisEx(g, level, 2)),
    ...pullGroups.flatMap(g => getCalisEx(g, level, 2)),
    ...legGroups.flatMap(g => getCalisEx(g, level, 2)),
    ...coreGroups.flatMap(g => getCalisEx(g, level, 1)),
  ];
  const duration = `${30 + exList.length * 4}–${40 + exList.length * 6} min`;
  const cals = level === 'beginner' ? 180 : level === 'intermediate' ? 270 : 370;
  return {
    dayName, focus,
    warmup: ['5 min light jogging in place', 'Arm circles 10x each direction', 'Hip circles 10x each direction', "World's greatest stretch 3x each side", 'Wrist circles 10x each direction'],
    exercises: exList,
    cooldown: ['Cat-cow stretch 60s', 'Pigeon pose 30s each side', 'Doorframe chest stretch 30s each side', "Child's pose 60s", 'Thread-the-needle 30s each side'],
    estimatedDuration: duration,
    caloriesBurned: cals + exList.length * 12,
  };
}

function buildCalisthenicsSchedule(days: number, objective: string, level: CalisthenicsLevel) {
  const splits: Record<number, Array<{ name: string; focus: string; push: CalisthenicsGroup[]; pull: CalisthenicsGroup[]; legs: CalisthenicsGroup[]; core: CalisthenicsGroup[] }>> = {
    2: [
      { name: 'Day 1', focus: 'Full Body A — Push & Legs', push: ['push'], pull: [], legs: ['legs'], core: ['core'] },
      { name: 'Day 2', focus: 'Full Body B — Pull & Core', push: [], pull: ['pull'], legs: ['legs'], core: ['core'] },
    ],
    3: [
      { name: 'Day 1', focus: 'Push (Chest, Shoulders, Triceps)', push: ['push'], pull: [], legs: [], core: ['core'] },
      { name: 'Day 2', focus: 'Pull (Back, Biceps)', push: [], pull: ['pull'], legs: [], core: ['core'] },
      { name: 'Day 3', focus: 'Legs & Core', push: [], pull: [], legs: ['legs'], core: ['core'] },
    ],
    4: [
      { name: 'Day 1', focus: 'Push — Chest, Shoulders & Triceps', push: ['push'], pull: [], legs: [], core: [] },
      { name: 'Day 2', focus: 'Pull — Back & Biceps', push: [], pull: ['pull'], legs: [], core: ['core'] },
      { name: 'Day 3', focus: 'Legs', push: [], pull: [], legs: ['legs'], core: [] },
      { name: 'Day 4', focus: 'Full Body Skills & Core', push: ['push'], pull: ['pull'], legs: [], core: ['core'] },
    ],
    5: [
      { name: 'Day 1', focus: 'Push A', push: ['push'], pull: [], legs: [], core: [] },
      { name: 'Day 2', focus: 'Pull A', push: [], pull: ['pull'], legs: [], core: [] },
      { name: 'Day 3', focus: 'Legs & Core', push: [], pull: [], legs: ['legs'], core: ['core'] },
      { name: 'Day 4', focus: 'Push B & Core', push: ['push'], pull: [], legs: [], core: ['core'] },
      { name: 'Day 5', focus: 'Pull B & Legs', push: [], pull: ['pull'], legs: ['legs'], core: [] },
    ],
    6: [
      { name: 'Day 1', focus: 'Push A', push: ['push'], pull: [], legs: [], core: [] },
      { name: 'Day 2', focus: 'Pull A', push: [], pull: ['pull'], legs: [], core: [] },
      { name: 'Day 3', focus: 'Legs A', push: [], pull: [], legs: ['legs'], core: ['core'] },
      { name: 'Day 4', focus: 'Push B + Core', push: ['push'], pull: [], legs: [], core: ['core'] },
      { name: 'Day 5', focus: 'Pull B', push: [], pull: ['pull'], legs: [], core: [] },
      { name: 'Day 6', focus: 'Legs B & Full Body', push: ['push'], pull: [], legs: ['legs'], core: ['core'] },
    ],
  };
  const capped = Math.min(Math.max(days, 2), 6) as 2 | 3 | 4 | 5 | 6;
  const template = splits[capped] || splits[3];
  return template.map(s => buildCalisthenicsDay(s.name, s.focus, s.push, s.pull, s.legs, s.core, level));
}

function generateFallbackCalisthenics(profile: UserProfile) {
  const level = profile.fitness_level as CalisthenicsLevel;
  const objectiveLabels: Record<string, string> = {
    lose_weight: 'Fat Loss', gain_muscle: 'Muscle Building', maintain_weight: 'Maintenance',
    improve_endurance: 'Endurance', improve_flexibility: 'Flexibility', general_fitness: 'General Fitness',
    athletic_performance: 'Athletic Performance',
  };
  const primary = profile.objectives[0] || 'general_fitness';
  const secondary = profile.objectives[1];
  const label = secondary
    ? `${objectiveLabels[primary] || 'Fitness'} & ${objectiveLabels[secondary] || 'Fitness'}`
    : (objectiveLabels[primary] || 'Fitness');
  const levelLabel = level.charAt(0).toUpperCase() + level.slice(1);
  const sessionNote = profile.session_duration_min ? ` Sessions fit within ${profile.session_duration_min} minutes.` : '';

  const skillWork: string[] = {
    beginner: [
      'Handstand practice: kick up against a wall and hold for 15–20s (3 sets)',
      'L-sit tuck hold on chairs: 3 × 10s',
      'Hollow body rock: 3 × 10 reps — the foundation of calisthenics',
      'Dead hang for grip strength: 3 × 20s',
    ],
    intermediate: [
      'Handstand wall-hold: 3 × 30-40s working towards freestanding',
      'L-sit progression: aim for 3 × 15s with straight legs',
      'Front lever tuck hold: 3 × 8s (full-body pulling skill)',
      'Muscle-up negatives on pull-up bar: 3 × 5 slow reps',
    ],
    advanced: [
      'Freestanding handstand practice: 10 × 10s balance attempts',
      'Front lever progressions: 3 × 10s full body or advanced tuck',
      'Planche lean holds: 3 × 20s (straight-arm pushing skill)',
      'Muscle-up: work up to 3 × 5 clean reps with full ROM',
    ],
  }[level] ?? [];

  return {
    planName: `${profile.days_per_week}-Day Calisthenics ${label} Plan`,
    objective: label,
    level: levelLabel,
    daysPerWeek: profile.days_per_week,
    estimatedDuration: profile.session_duration_min ? `${profile.session_duration_min} min` : level === 'beginner' ? '30–45 min' : level === 'intermediate' ? '45–60 min' : '55–75 min',
    equipment: level === 'beginner' ? ['None required', 'Optional: pull-up bar'] : ['Pull-up bar', 'Parallel bars or chairs', 'Optional: dip bars, rings'],
    overview: `A ${levelLabel.toLowerCase()} calisthenics program for ${profile.days_per_week} training days per week.${sessionNote} Uses your bodyweight as resistance — no machines required. Exercises include regressions (easier) and progressions (harder) so you can always scale appropriately.`,
    weeklySchedule: buildCalisthenicsSchedule(profile.days_per_week, primary, level),
    skillWork,
    generalTips: [
      'Master the basics before advancing — perfect push-ups trump sloppy archer push-ups.',
      'Consistency beats intensity: showing up is the most important variable.',
      'Control the negative (lowering) phase — slow eccentrics build strength faster.',
      'Film yourself to check form. Joint stacking and body alignment matter greatly.',
      'Rest 2 minutes between hard skill sets; 60–90s for conditioning exercises.',
      'Sleep 7–9 hours — tendon and connective tissue recovery is especially important in calisthenics.',
      primary === 'lose_weight' ? 'Keep rest periods short (45–60s) to elevate heart rate and burn more calories.' :
      primary === 'gain_muscle' ? 'Eat sufficient protein (1.6–2.2g per kg bodyweight) to support muscle growth.' :
      'Listen to your body — if something hurts (sharp pain), stop and rest.',
    ],
    progressionAdvice: {
      beginner: 'Add 1–2 reps or 5s of hold per week. When you can complete all sets with perfect form at the top of the rep range, move to the "harder variation" listed for each exercise.',
      intermediate: 'Progress by adding reps, slowing tempo (3–0–3), or advancing to the harder variation. Introduce weighted pull-ups/dips when bodyweight reps exceed 15.',
      advanced: 'Use periodisation: cycle 4-week strength blocks (low reps, high intensity) with 4-week volume blocks. Track all PRs. Skills like handstand and front lever require dedicated daily practice.',
    }[level] ?? '',
    restDayActivities: ['Light walking (20–30 min)', 'Yoga or mobility flow', 'Swimming (leisure)', 'Foam rolling — focus on lats, pecs, and hip flexors', 'Handstand practice (skill work is low-fatigue and can be done daily)'],
  };
}

export async function generateCalisthenicsPlan(profile: UserProfile): Promise<unknown> {
  const systemPrompt = `You are an expert calisthenics coach and certified personal trainer specialising in bodyweight training. Generate a detailed, personalised calisthenics workout plan as a JSON object. Every exercise must be bodyweight or minimal equipment (pull-up bar, dip bars, rings). Return ONLY valid JSON with this exact structure: { "planName": string, "objective": string, "level": string, "daysPerWeek": number, "estimatedDuration": string, "equipment": string[], "overview": string, "weeklySchedule": [{ "dayName": string, "focus": string, "warmup": string[], "exercises": [{ "name": string, "sets": number, "reps": string, "rest": string, "instructions": string, "musclesWorked": string[], "difficulty": string, "equipment": string, "easierVariation": string, "harderVariation": string }], "cooldown": string[], "estimatedDuration": string, "caloriesBurned": number }], "skillWork": string[], "generalTips": string[], "progressionAdvice": string, "restDayActivities": string[] }`;

  const objectivesInfo = profile.objectives.length > 1
    ? `Primary objectives: ${profile.objectives[0]} and ${profile.objectives[1]}.`
    : `Objective: ${profile.objectives[0] || 'general_fitness'}.`;

  const durationInfo = profile.session_duration_min
    ? `Keep each session within ${profile.session_duration_min} minutes.`
    : '';

  const userPrompt = `Create a ${profile.days_per_week}-day calisthenics plan for: Name: ${profile.name || 'User'}, Age: ${profile.age}, Gender: ${profile.gender}, Weight: ${profile.weight}${profile.weight_unit}, Height: ${profile.height}${profile.height_unit}, ${objectivesInfo} ${durationInfo} Fitness Level: ${profile.fitness_level}, Activity Level: ${profile.activity_level}. Include easierVariation and harderVariation for every exercise. Include skill work progressions (handstand, L-sit, muscle-up, etc.) appropriate to the fitness level.`;

  const aiResult = await generateWithOpenAI(systemPrompt, userPrompt);
  return aiResult ?? generateFallbackCalisthenics(profile);
}
