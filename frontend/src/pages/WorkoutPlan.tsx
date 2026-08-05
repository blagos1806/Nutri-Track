import { useEffect, useState, useRef } from 'react';
import { plansAPI } from '../services/api';
import { WorkoutPlan, WorkoutDay, Exercise, MuscleGroup } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import {
  Dumbbell, RefreshCw, ChevronDown, ChevronUp, Check,
  Clock, Flame, Target, Info, Play, Pause, RotateCcw, Loader2,
  Trash2, Layers, Pencil, X, Download, FileText, FileSpreadsheet
} from 'lucide-react';
import { exportWorkoutPlanPdf, exportWorkoutPlanCsv } from '../services/exportPlan';

interface PlanMeta {
  id: number;
  planName: string;
  customName: string | null;
  objective: string;
  daysPerWeek: number;
  is_active: boolean;
  created_at: string;
}

const MUSCLE_PARTS_MAP: Record<string, string[]> = {
  chest: ['Pectoralis Major (sternal head)', 'Pectoralis Major (clavicular head)'],
  'upper chest': ['Pectoralis Major (clavicular head)'],
  'lower chest': ['Pectoralis Major (sternal/lower fibers)'],
  'inner chest': ['Pectoralis Major (adduction focus)'],
  'outer chest': ['Pectoralis Major (lateral fibers emphasis)'],
  back: ['Latissimus Dorsi', 'Rhomboids', 'Middle/Lower Trapezius'],
  'upper back': ['Rhomboids', 'Middle Trapezius', 'Rear Deltoid'],
  lats: ['Latissimus Dorsi', 'Teres Major'],
  'middle back': ['Rhomboids', 'Middle Trapezius'],
  'lower back': ['Erector Spinae', 'Multifidus'],
  shoulders: ['Anterior Deltoid', 'Lateral Deltoid', 'Posterior Deltoid'],
  deltoids: ['Anterior Deltoid', 'Lateral Deltoid', 'Posterior Deltoid'],
  'front deltoids': ['Anterior Deltoid'],
  'side deltoids': ['Lateral Deltoid'],
  'rear deltoids': ['Posterior Deltoid'],
  triceps: ['Long Head', 'Lateral Head', 'Medial Head'],
  biceps: ['Long Head', 'Short Head'],
  'biceps peak': ['Long Head'],
  'biceps long head': ['Long Head'],
  brachialis: ['Brachialis'],
  forearms: ['Brachioradialis', 'Forearm Flexors/Extensors'],
  legs: ['Quadriceps', 'Hamstrings', 'Adductors', 'Calves'],
  quads: ['Rectus Femoris', 'Vastus Lateralis', 'Vastus Medialis', 'Vastus Intermedius'],
  hamstrings: ['Biceps Femoris', 'Semitendinosus', 'Semimembranosus'],
  glutes: ['Gluteus Maximus', 'Gluteus Medius', 'Gluteus Minimus'],
  core: ['Rectus Abdominis', 'Transverse Abdominis', 'Internal/External Obliques'],
  abs: ['Rectus Abdominis', 'Transverse Abdominis'],
  obliques: ['Internal Oblique', 'External Oblique'],
  'upper abs': ['Rectus Abdominis (upper fibers)'],
  'lower abs': ['Rectus Abdominis (lower fibers)'],
  'deep core': ['Transverse Abdominis', 'Multifidus'],
};

function inferMuscleParts(exercise: Exercise): string[] {
  const fromWorked = (exercise.musclesWorked || [])
    .flatMap((group) => MUSCLE_PARTS_MAP[group.toLowerCase()] || []);

  const name = exercise.name.toLowerCase();
  const inferred: string[] = [];
  if (name.includes('bench') || name.includes('push-up')) {
    inferred.push('Pectoralis Major (sternal head)', 'Anterior Deltoid', 'Triceps (Long/Lateral Head)');
  }
  if (name.includes('curl')) {
    inferred.push('Biceps (Long/Short Head)', 'Brachialis');
  }
  if (name.includes('hammer curl')) {
    inferred.push('Brachialis', 'Brachioradialis');
  }
  if (name.includes('row') || name.includes('pull-up') || name.includes('pulldown')) {
    inferred.push('Latissimus Dorsi', 'Rhomboids', 'Middle Trapezius');
  }
  if (name.includes('squat') || name.includes('lunge')) {
    inferred.push('Quadriceps', 'Gluteus Maximus');
  }
  if (name.includes('hip thrust') || name.includes('glute bridge')) {
    inferred.push('Gluteus Maximus', 'Gluteus Medius');
  }

  return Array.from(new Set([...fromWorked, ...inferred])).slice(0, 6);
}

const MUSCLE_GROUP_OPTIONS: Array<{ key: MuscleGroup; label: string; emoji: string }> = [
  { key: 'chest', label: 'Chest', emoji: '🏋️' },
  { key: 'back', label: 'Back', emoji: '🔗' },
  { key: 'shoulders', label: 'Shoulders', emoji: '🦾' },
  { key: 'triceps', label: 'Triceps', emoji: '💪' },
  { key: 'biceps', label: 'Biceps', emoji: '🤸' },
  { key: 'legs', label: 'Legs', emoji: '🦵' },
  { key: 'glutes', label: 'Glutes', emoji: '🍑' },
  { key: 'core', label: 'Core', emoji: '🎯' },
  { key: 'abs', label: 'Abs', emoji: '🧱' },
  { key: 'cardio', label: 'Cardio', emoji: '❤️' },
];

const WORKOUT_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function PersonalizedGeneratorCard({
  selectedGroups,
  selectedDays,
  duration,
  notes,
  onToggleGroup,
  onToggleDay,
  onDurationChange,
  onNotesChange,
  onGenerate,
  generating,
}: {
  selectedGroups: MuscleGroup[];
  selectedDays: string[];
  duration: number;
  notes: string;
  onToggleGroup: (group: MuscleGroup) => void;
  onToggleDay: (day: string) => void;
  onDurationChange: (duration: number) => void;
  onNotesChange: (notes: string) => void;
  onGenerate: () => void;
  generating: boolean;
}) {
  return (
    <div className="card space-y-4">
      <div>
        <p className="text-xs text-brand-400 font-semibold uppercase tracking-wider">Personalized Generator</p>
        <h3 className="text-lg font-semibold text-white mt-1">Build a custom workout plan</h3>
        <p className="text-xs text-gray-500 mt-1">Choose focus muscles, training days, preferred session length, and any special instructions.</p>
      </div>

      <div>
        <p className="text-xs text-gray-400 mb-2">Focus muscle groups</p>
        <div className="flex flex-wrap gap-2">
          {MUSCLE_GROUP_OPTIONS.map(({ key, label, emoji }) => {
            const active = selectedGroups.includes(key);
            return (
              <button
                key={key}
                onClick={() => onToggleGroup(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  active
                    ? 'bg-violet-500/10 border-violet-500 text-violet-300'
                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                <span className="mr-1">{emoji}</span>{label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-xs text-gray-400 mb-2">Workout days</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {WORKOUT_DAYS.map((day) => {
            const active = selectedDays.includes(day);
            return (
              <button
                key={day}
                onClick={() => onToggleDay(day)}
                className={`px-3 py-2 rounded-xl text-xs border transition-all ${
                  active
                    ? 'bg-brand-500/10 border-brand-500 text-brand-300'
                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                {day.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-gray-400">Session length</p>
          <p className="text-xs text-brand-300 font-semibold">{duration} min</p>
        </div>
        <input
          type="range"
          min={20}
          max={120}
          step={5}
          value={duration}
          onChange={(e) => onDurationChange(Number(e.target.value))}
          className="w-full accent-brand-500"
        />
      </div>

      <div>
        <label className="text-xs text-gray-400 block mb-2">Observations / workout description</label>
        <textarea
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          maxLength={800}
          rows={4}
          placeholder="Example: prioritize low-impact exercises, avoid overhead movements, include short conditioning finishers..."
          className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-gray-200 placeholder:text-gray-600 focus:outline-none focus:border-brand-500"
        />
      </div>

      <button onClick={onGenerate} disabled={generating} className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2">
        {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Dumbbell className="h-4 w-4" />}
        {generating ? 'Generating personalised plan…' : 'Generate Personalised Plan'}
      </button>
    </div>
  );
}

function RestTimer({ seconds, onReset }: { seconds: number; onReset: () => void }) {
  const [timeLeft, setTimeLeft] = useState(seconds);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 1) { setRunning(false); clearInterval(intervalRef.current!); return 0; }
          return t - 1;
        });
      }, 1000);
    } else {
      clearInterval(intervalRef.current!);
    }
    return () => clearInterval(intervalRef.current!);
  }, [running]);

  function reset() { setRunning(false); setTimeLeft(seconds); onReset(); }

  const pct = ((seconds - timeLeft) / seconds) * 100;
  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;

  return (
    <div className="flex items-center gap-3 bg-gray-800/60 rounded-xl px-4 py-2">
      <div className="relative w-10 h-10">
        <svg className="-rotate-90 w-10 h-10">
          <circle cx="20" cy="20" r="16" fill="none" stroke="#1f2937" strokeWidth="3" />
          <circle cx="20" cy="20" r="16" fill="none" stroke="#10b981" strokeWidth="3"
            strokeDasharray={`${2 * Math.PI * 16}`}
            strokeDashoffset={`${2 * Math.PI * 16 * (1 - pct / 100)}`}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
          {m}:{s.toString().padStart(2, '0')}
        </span>
      </div>
      <div className="flex gap-1.5">
        <button onClick={() => setRunning(r => !r)} className="bg-brand-500 hover:bg-brand-600 text-white rounded-lg p-1.5 transition-colors">
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button onClick={reset} className="bg-gray-700 hover:bg-gray-600 text-white rounded-lg p-1.5 transition-colors">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function ExerciseCard({
  exercise,
  index,
  completed,
  onToggle,
}: {
  exercise: Exercise;
  index: number;
  completed: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showTimer, setShowTimer] = useState(false);
  const restSeconds = parseInt(exercise.rest) || 60;
  const targetParts = inferMuscleParts(exercise);

  return (
    <div className={`border rounded-xl transition-all duration-200 ${completed ? 'border-brand-500/30 bg-brand-500/5' : 'border-gray-700 bg-gray-800/50'}`}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <button
            onClick={onToggle}
            className={`mt-0.5 flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
              completed ? 'bg-brand-500 border-brand-500' : 'border-gray-600 hover:border-brand-500'
            }`}
          >
            {completed && <Check className="h-3.5 w-3.5 text-white" />}
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs text-gray-500 font-medium">#{index + 1}</span>
                <h4 className={`font-semibold text-sm mt-0.5 ${completed ? 'text-brand-400 line-through opacity-70' : 'text-white'}`}>
                  {exercise.name}
                </h4>
              </div>
              <button onClick={() => setExpanded(e => !e)} className="text-gray-500 hover:text-gray-300 transition-colors shrink-0">
                {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex flex-wrap gap-3 mt-2">
              <span className="badge bg-blue-500/10 text-blue-400">{exercise.sets} sets × {exercise.reps}</span>
              <span className="badge bg-gray-700/50 text-gray-400"><Clock className="h-3 w-3" /> {exercise.rest}</span>
              {exercise.equipment !== 'None' && (
                <span className="badge bg-gray-700/50 text-gray-400">📦 {exercise.equipment}</span>
              )}
            </div>
          </div>
        </div>

        {expanded && (
          <div className="mt-4 pl-9 space-y-3">
            <div className="bg-gray-900 rounded-xl p-3">
              <p className="text-xs text-brand-400 font-medium flex items-center gap-1 mb-1">
                <Info className="h-3 w-3" /> How to perform
              </p>
              <p className="text-sm text-gray-300 leading-relaxed">{exercise.instructions}</p>
            </div>

            {exercise.musclesWorked?.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 mb-1.5">Muscles worked:</p>
                <div className="flex flex-wrap gap-1.5">
                  {exercise.musclesWorked.map(m => (
                    <span key={m} className="badge bg-violet-500/10 text-violet-400">{m}</span>
                  ))}
                </div>
              </div>
            )}

            {targetParts.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 mb-1.5">Targeted muscle parts:</p>
                <div className="flex flex-wrap gap-1.5">
                  {targetParts.map((part) => (
                    <span key={part} className="badge bg-emerald-500/10 text-emerald-400">{part}</span>
                  ))}
                </div>
              </div>
            )}

            {!showTimer ? (
              <button
                onClick={() => setShowTimer(true)}
                className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1"
              >
                <Clock className="h-3.5 w-3.5" /> Start rest timer ({exercise.rest})
              </button>
            ) : (
              <RestTimer seconds={restSeconds} onReset={() => setShowTimer(false)} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DayCard({ day, dayIdx }: { day: WorkoutDay; dayIdx: number }) {
  const [open, setOpen] = useState(dayIdx === 0);
  const [completed, setCompleted] = useState<Set<number>>(new Set());

  function toggle(i: number) {
    setCompleted(s => {
      const n = new Set(s);
      n.has(i) ? n.delete(i) : n.add(i);
      return n;
    });
  }

  const pct = day.exercises.length > 0 ? Math.round((completed.size / day.exercises.length) * 100) : 0;

  return (
    <div className="card">
      <button className="w-full flex items-center gap-4 text-left" onClick={() => setOpen(o => !o)}>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${open ? 'bg-blue-500/10' : 'bg-gray-800'}`}>
          <Dumbbell className={`h-5 w-5 ${open ? 'text-blue-400' : 'text-gray-500'}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-white text-sm">{day.dayName}</p>
            {pct === 100 && <span className="badge bg-brand-500/10 text-brand-400">✓ Done</span>}
          </div>
          <p className="text-xs text-gray-500 truncate">{day.focus}</p>
          <div className="flex items-center gap-3 mt-1.5">
            <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
              <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-xs text-gray-500 shrink-0">{completed.size}/{day.exercises.length}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 shrink-0">
          <Clock className="h-3.5 w-3.5" />{day.estimatedDuration}
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {open && (
        <div className="mt-5 space-y-4 animate-fade-in">
          {/* Warmup */}
          {day.warmup?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-yellow-400 uppercase tracking-wider mb-2">Warm-up</p>
              <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-xl p-3 space-y-1">
                {day.warmup.map((w, i) => (
                  <p key={i} className="text-sm text-gray-300 flex items-center gap-2">
                    <span className="text-yellow-500">›</span> {w}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Exercises */}
          <div>
            <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-2">Exercises</p>
            <div className="space-y-2.5">
              {day.exercises.map((ex, i) => (
                <ExerciseCard
                  key={i}
                  exercise={ex}
                  index={i}
                  completed={completed.has(i)}
                  onToggle={() => toggle(i)}
                />
              ))}
            </div>
          </div>

          {/* Cooldown */}
          {day.cooldown?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-cyan-400 uppercase tracking-wider mb-2">Cool-down</p>
              <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-xl p-3 space-y-1">
                {day.cooldown.map((c, i) => (
                  <p key={i} className="text-sm text-gray-300 flex items-center gap-2">
                    <span className="text-cyan-500">›</span> {c}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Stats bar */}
          <div className="flex flex-wrap gap-3 pt-2 border-t border-gray-800">
            <span className="flex items-center gap-1.5 text-xs text-gray-400">
              <Flame className="h-4 w-4 text-orange-400" /> ~{day.caloriesBurned} kcal
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-400">
              <Target className="h-4 w-4 text-brand-400" /> {day.exercises.length} exercises
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkoutPlanPage() {
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [customName, setCustomName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<'schedule' | 'tips'>('schedule');
  const [allPlans, setAllPlans] = useState<PlanMeta[]>([]);
  const [planLimit, setPlanLimit] = useState(3);
  const [showManage, setShowManage] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [selectedGroups, setSelectedGroups] = useState<MuscleGroup[]>([]);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [sessionDuration, setSessionDuration] = useState(45);
  const [workoutNotes, setWorkoutNotes] = useState('');
  const { success, error: toastError } = useToast();

  function toggleGroup(group: MuscleGroup) {
    setSelectedGroups((prev) => prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]);
  }

  function toggleDay(day: string) {
    setSelectedDays((prev) => prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]);
  }

  async function loadAllPlans() {
    try {
      const res = await plansAPI.listWorkouts();
      setAllPlans(res.data.plans ?? []);
      setPlanLimit(res.data.limit ?? 3);
    } catch { /**/ }
  }

  useEffect(() => {
    Promise.all([
      plansAPI.getWorkout().then(res => { setPlan(res.data.plan); setCreatedAt(res.data.created_at); setCustomName(res.data.customName || null); }).catch(() => {}),
      loadAllPlans(),
    ]).finally(() => setLoading(false));
  }, []);

  async function generateWorkout(usePreferences = false) {
    setGenerating(true);
    try {
      const trimmedNotes = workoutNotes.trim();
      const payload = usePreferences ? {
        muscle_groups: selectedGroups.length > 0 ? selectedGroups : undefined,
        workout_days: selectedDays.length > 0 ? selectedDays : undefined,
        session_duration: sessionDuration,
        workout_notes: trimmedNotes || undefined,
      } : undefined;
      const res = await plansAPI.generateWorkout(payload);
      setPlan(res.data.plan);
      setCreatedAt(new Date().toISOString());
      setCustomName(null);
      await loadAllPlans();
      success(usePreferences ? 'Personalised workout plan generated!' : 'New workout plan generated!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to generate plan';
      toastError(msg);
    } finally {
      setGenerating(false);
    }
  }

  async function activatePlan(id: number) {
    try {
      const res = await plansAPI.activateWorkout(id);
      setPlan(res.data.plan);
      setCreatedAt(res.data.created_at);
      setCustomName(res.data.customName || null);
      await loadAllPlans();
      success('Plan activated!');
    } catch {
      toastError('Failed to activate plan');
    }
  }

  async function deletePlan(id: number) {
    try {
      const res = await plansAPI.deleteWorkout(id);
      if (res.data.planChanged) {
        if (res.data.newActivePlan) {
          setPlan(res.data.newActivePlan.plan);
          setCreatedAt(res.data.newActivePlan.created_at);
          setCustomName(res.data.newActivePlan.customName || null);
        } else {
          setPlan(null);
          setCreatedAt(null);
          setCustomName(null);
        }
      }
      await loadAllPlans();
      success('Plan deleted');
    } catch {
      toastError('Failed to delete plan');
    }
  }

  async function renamePlan(id: number) {
    const name = renameValue.trim();
    if (!name) return;
    try {
      await plansAPI.renameWorkout(id, name);
      const wasActive = allPlans.find(p => p.id === id)?.is_active;
      setAllPlans(prev => prev.map(p => p.id === id ? { ...p, customName: name } : p));
      if (wasActive) setCustomName(name);
      setRenamingId(null);
      success('Plan renamed!');
    } catch {
      toastError('Failed to rename plan');
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center min-h-64">
      <LoadingSpinner size="lg" />
    </div>
  );

  if (!plan) return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col items-center justify-center min-h-40 text-center">
        <div className="text-4xl mb-4">🏋️</div>
        <h2 className="text-xl font-bold text-white mb-2">No workout plan yet</h2>
        <p className="text-gray-400 text-sm">Create a quick plan or fully personalize your next one.</p>
        <button onClick={() => generateWorkout(false)} disabled={generating} className="btn-secondary mt-4 flex items-center gap-2">
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Quick Generate
        </button>
      </div>
      <PersonalizedGeneratorCard
        selectedGroups={selectedGroups}
        selectedDays={selectedDays}
        duration={sessionDuration}
        notes={workoutNotes}
        onToggleGroup={toggleGroup}
        onToggleDay={toggleDay}
        onDurationChange={setSessionDuration}
        onNotesChange={setWorkoutNotes}
        onGenerate={() => generateWorkout(true)}
        generating={generating}
      />
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex-1">
          <p className="text-xs text-blue-400 font-semibold uppercase tracking-wider mb-1">Workout Plan</p>
          <h1 className="text-2xl font-bold text-white">{customName || plan.planName}</h1>
          <p className="text-gray-400 text-sm mt-1">{plan.overview}</p>
          {createdAt && (
            <p className="text-xs text-gray-600 mt-2">
              Generated {new Date(createdAt).toLocaleDateString('en', { month: 'long', day: 'numeric' })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 self-start">
          <div className="relative group">
            <button className="btn-secondary flex items-center gap-2">
              <Download className="h-4 w-4" /> Export <ChevronDown className="h-3 w-3" />
            </button>
            <div className="absolute right-0 mt-1 w-40 bg-gray-800 border border-gray-700 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
              <button onClick={() => exportWorkoutPlanPdf(plan)} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700/60 rounded-t-xl">
                <FileText className="h-4 w-4 text-red-400" /> PDF
              </button>
              <button onClick={() => exportWorkoutPlanCsv(plan)} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700/60 rounded-b-xl">
                <FileSpreadsheet className="h-4 w-4 text-green-400" /> CSV
              </button>
            </div>
          </div>
          <button
            onClick={() => generateWorkout(false)}
            disabled={generating}
            className="btn-secondary flex items-center gap-2"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {generating ? 'Regenerating…' : 'Regenerate'}
          </button>
        </div>
      </div>

      {/* Plan metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Objective', value: plan.objective },
          { label: 'Days/week', value: `${plan.daysPerWeek} days` },
          { label: 'Session length', value: plan.estimatedDuration },
          { label: 'Sessions', value: `${plan.weeklySchedule?.length ?? 0} planned` },
        ].map(({ label, value }) => (
          <div key={label} className="card-sm">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-sm font-semibold text-white mt-0.5">{value}</p>
          </div>
        ))}
      </div>

      <PersonalizedGeneratorCard
        selectedGroups={selectedGroups}
        selectedDays={selectedDays}
        duration={sessionDuration}
        notes={workoutNotes}
        onToggleGroup={toggleGroup}
        onToggleDay={toggleDay}
        onDurationChange={setSessionDuration}
        onNotesChange={setWorkoutNotes}
        onGenerate={() => generateWorkout(true)}
        generating={generating}
      />

      {/* My Plans manager */}
      {allPlans.length >= 1 && (
        <div className="card">
          <button
            className="w-full flex items-center justify-between"
            onClick={() => setShowManage(m => !m)}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="h-4 w-4 text-brand-400" />
              My Plans ({allPlans.length}/{planLimit})
            </span>
            {showManage ? <ChevronUp className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
          </button>

          {showManage && (
            <div className="mt-4 space-y-2 animate-fade-in">
              {allPlans.length >= planLimit && (
                <p className="text-xs text-amber-400/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                  Plan limit reached — delete a plan before generating a new one.
                </p>
              )}
              {allPlans.map(p => (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 ${
                    p.is_active ? 'bg-brand-500/10 border border-brand-500/30' : 'bg-gray-800/50'
                  }`}
                >
                  {renamingId === p.id ? (
                    <>
                      <input
                        className="flex-1 bg-gray-900 border border-brand-500 rounded-lg px-2 py-1 text-sm text-white focus:outline-none min-w-0"
                        value={renameValue}
                        autoFocus
                        onChange={e => setRenameValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') renamePlan(p.id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                      />
                      <button onClick={() => renamePlan(p.id)} className="text-xs text-brand-400 hover:text-brand-300 font-medium px-2 py-1 bg-brand-500/10 rounded-lg shrink-0">Save</button>
                      <button onClick={() => setRenamingId(null)} className="text-gray-500 hover:text-gray-300 shrink-0"><X className="h-3.5 w-3.5" /></button>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{p.customName || p.planName}</p>
                        <p className="text-xs text-gray-500">
                          {p.daysPerWeek} days/wk · {new Date(p.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      </div>
                      <button
                        onClick={() => { setRenamingId(p.id); setRenameValue(p.customName || p.planName); }}
                        className="text-gray-600 hover:text-gray-400 transition-colors shrink-0"
                        title="Rename"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {p.is_active ? (
                        <span className="badge bg-brand-500/20 text-brand-400 shrink-0">Active</span>
                      ) : (
                        <button
                          onClick={() => activatePlan(p.id)}
                          className="text-xs text-brand-400 hover:text-brand-300 shrink-0 font-medium"
                        >
                          Use this
                        </button>
                      )}
                      <button
                        onClick={() => deletePlan(p.id)}
                        className="text-gray-600 hover:text-red-400 transition-colors shrink-0"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab nav */}
      <div className="flex border-b border-gray-800">
        {(['schedule', 'tips'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-3 text-sm font-medium capitalize transition-all border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-brand-500 text-brand-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab === 'schedule' ? '📅 Weekly Schedule' : '💡 Tips & Progression'}
          </button>
        ))}
      </div>

      {/* Schedule tab */}
      {activeTab === 'schedule' && (
        <div className="space-y-4">
          {plan.weeklySchedule?.map((day, i) => (
            <DayCard key={i} day={day} dayIdx={i} />
          ))}

          {/* Rest days */}
          {plan.restDayActivities?.length > 0 && (
            <div className="card border-dashed border-gray-700">
              <h3 className="text-sm font-semibold text-gray-400 mb-3 flex items-center gap-2">
                ☁️ Rest Day Activities
              </h3>
              <div className="flex flex-wrap gap-2">
                {plan.restDayActivities.map((act, i) => (
                  <span key={i} className="badge bg-gray-800 text-gray-400 border border-gray-700">{act}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tips tab */}
      {activeTab === 'tips' && (
        <div className="space-y-5">
          <div className="card">
            <h3 className="text-sm font-semibold text-brand-400 mb-4 flex items-center gap-2">
              <Target className="h-4 w-4" /> General Tips
            </h3>
            <div className="space-y-3">
              {plan.generalTips?.map((tip, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="w-5 h-5 bg-brand-500/10 text-brand-400 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-sm text-gray-300 leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>
          </div>

          {plan.progressionAdvice && (
            <div className="card bg-blue-500/5 border-blue-500/20">
              <h3 className="text-sm font-semibold text-blue-400 mb-2 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" /> Progression Advice
              </h3>
              <p className="text-sm text-gray-300 leading-relaxed">{plan.progressionAdvice}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TrendingUp(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  );
}
