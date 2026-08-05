import { useEffect, useState, useRef } from 'react';
import { plansAPI } from '../services/api';
import { CalisthenicsPlan, CalisthenicsDay, CalisthenicsExercise } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import {
  PersonStanding, RefreshCw, ChevronDown, ChevronUp, Check,
  Clock, Flame, Target, Info, Play, Pause, RotateCcw, Loader2,
  Trash2, Layers, Pencil, X, ArrowDown, ArrowUp, Zap, Download, FileText, FileSpreadsheet,
} from 'lucide-react';
import { exportCalisthenicsPlanPdf, exportCalisthenicsPlanCsv } from '../services/exportPlan';

interface CalisthenicsMeta {
  id: number;
  planName: string;
  customName: string | null;
  objective: string;
  level: string;
  daysPerWeek: number;
  is_active: boolean;
  created_at: string;
}

// ─── Rest Timer ───────────────────────────────────────────────────────────────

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
          <circle cx="20" cy="20" r="16" fill="none" stroke="#8b5cf6" strokeWidth="3"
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
        <button onClick={() => setRunning(r => !r)} className="bg-violet-500 hover:bg-violet-600 text-white rounded-lg p-1.5 transition-colors">
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button onClick={reset} className="bg-gray-700 hover:bg-gray-600 text-white rounded-lg p-1.5 transition-colors">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Exercise Card ────────────────────────────────────────────────────────────

function ExerciseCard({
  exercise, index, completed, onToggle,
}: {
  exercise: CalisthenicsExercise;
  index: number;
  completed: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showTimer, setShowTimer] = useState(false);
  const restSeconds = parseInt(exercise.rest) || 60;

  return (
    <div className={`border rounded-xl transition-all duration-200 ${completed ? 'border-violet-500/30 bg-violet-500/5' : 'border-gray-700 bg-gray-800/50'}`}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <button
            onClick={onToggle}
            className={`mt-0.5 flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
              completed ? 'bg-violet-500 border-violet-500' : 'border-gray-600 hover:border-violet-500'
            }`}
          >
            {completed && <Check className="h-3.5 w-3.5 text-white" />}
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs text-gray-500 font-medium">#{index + 1}</span>
                <h4 className={`font-semibold text-sm mt-0.5 ${completed ? 'text-violet-400 line-through opacity-70' : 'text-white'}`}>
                  {exercise.name}
                </h4>
              </div>
              <button onClick={() => setExpanded(e => !e)} className="text-gray-500 hover:text-gray-300 transition-colors shrink-0">
                {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mt-2">
              <span className="badge bg-violet-500/10 text-violet-400">{exercise.sets} sets × {exercise.reps}</span>
              <span className="badge bg-gray-700/50 text-gray-400"><Clock className="h-3 w-3" /> {exercise.rest}</span>
              {exercise.equipment && exercise.equipment !== 'None' && (
                <span className="badge bg-gray-700/50 text-gray-400">📦 {exercise.equipment}</span>
              )}
            </div>
          </div>
        </div>

        {expanded && (
          <div className="mt-4 pl-9 space-y-3">
            {/* Instructions */}
            <div className="bg-gray-900 rounded-xl p-3">
              <p className="text-xs text-violet-400 font-medium flex items-center gap-1 mb-1">
                <Info className="h-3 w-3" /> How to perform
              </p>
              <p className="text-sm text-gray-300 leading-relaxed">{exercise.instructions}</p>
            </div>

            {/* Muscles worked */}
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

            {/* Easier / Harder variations */}
            {(exercise.easierVariation || exercise.harderVariation) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {exercise.easierVariation && (
                  <div className="bg-green-500/5 border border-green-500/20 rounded-xl p-2.5">
                    <p className="text-xs text-green-400 font-medium flex items-center gap-1 mb-1">
                      <ArrowDown className="h-3 w-3" /> Too hard? Try:
                    </p>
                    <p className="text-xs text-gray-300">{exercise.easierVariation}</p>
                  </div>
                )}
                {exercise.harderVariation && (
                  <div className="bg-orange-500/5 border border-orange-500/20 rounded-xl p-2.5">
                    <p className="text-xs text-orange-400 font-medium flex items-center gap-1 mb-1">
                      <ArrowUp className="h-3 w-3" /> Too easy? Progress to:
                    </p>
                    <p className="text-xs text-gray-300">{exercise.harderVariation}</p>
                  </div>
                )}
              </div>
            )}

            {/* Rest timer */}
            {!showTimer ? (
              <button
                onClick={() => setShowTimer(true)}
                className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1"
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

// ─── Day Card ─────────────────────────────────────────────────────────────────

function DayCard({ day, dayIdx }: { day: CalisthenicsDay; dayIdx: number }) {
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
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${open ? 'bg-violet-500/10' : 'bg-gray-800'}`}>
          <PersonStanding className={`h-5 w-5 ${open ? 'text-violet-400' : 'text-gray-500'}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-white text-sm">{day.dayName}</p>
            {pct === 100 && <span className="badge bg-violet-500/10 text-violet-400">✓ Done</span>}
          </div>
          <p className="text-xs text-gray-500 truncate">{day.focus}</p>
          <div className="flex items-center gap-3 mt-1.5">
            <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
              <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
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
          {/* Warm-up */}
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
            <p className="text-xs font-semibold text-violet-400 uppercase tracking-wider mb-2">Exercises</p>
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

          {/* Cool-down */}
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

          {/* Stats */}
          <div className="flex flex-wrap gap-3 pt-2 border-t border-gray-800">
            <span className="flex items-center gap-1.5 text-xs text-gray-400">
              <Flame className="h-4 w-4 text-orange-400" /> ~{day.caloriesBurned} kcal
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-400">
              <Target className="h-4 w-4 text-violet-400" /> {day.exercises.length} exercises
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CalisthenicsPlanPage() {
  const [plan, setPlan] = useState<CalisthenicsPlan | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [customName, setCustomName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<'schedule' | 'skills' | 'tips'>('schedule');
  const [allPlans, setAllPlans] = useState<CalisthenicsMeta[]>([]);
  const [planLimit, setPlanLimit] = useState(3);
  const [showManage, setShowManage] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const { success, error: toastError } = useToast();

  async function loadAllPlans() {
    try {
      const res = await plansAPI.listCalisthenics();
      setAllPlans(res.data.plans ?? []);
      setPlanLimit(res.data.limit ?? 3);
    } catch { /**/ }
  }

  useEffect(() => {
    Promise.all([
      plansAPI.getCalisthenics().then(res => {
        setPlan(res.data.plan);
        setCreatedAt(res.data.created_at);
        setCustomName(res.data.customName || null);
      }).catch(() => {}),
      loadAllPlans(),
    ]).finally(() => setLoading(false));
  }, []);

  async function regenerate() {
    setGenerating(true);
    try {
      const res = await plansAPI.generateCalisthenics();
      setPlan(res.data.plan);
      setCreatedAt(new Date().toISOString());
      setCustomName(null);
      await loadAllPlans();
      success('New calisthenics plan generated!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to generate plan';
      toastError(msg);
    } finally {
      setGenerating(false);
    }
  }

  async function activatePlan(id: number) {
    try {
      const res = await plansAPI.activateCalisthenics(id);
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
      const res = await plansAPI.deleteCalisthenics(id);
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
      await plansAPI.renameCalisthenics(id, name);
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
    <div className="flex flex-col items-center justify-center min-h-64 text-center">
      <div className="text-4xl mb-4">🤸</div>
      <h2 className="text-xl font-bold text-white mb-2">No calisthenics plan yet</h2>
      <p className="text-gray-400 text-sm mb-2">Generate a bodyweight plan — no machines required.</p>
      <p className="text-gray-500 text-xs mb-6">Can be done at home, in a park, or at the gym.</p>
      <button onClick={regenerate} disabled={generating} className="btn-primary flex items-center gap-2">
        {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PersonStanding className="h-4 w-4" />}
        Generate Calisthenics Plan
      </button>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex-1">
          <p className="text-xs text-violet-400 font-semibold uppercase tracking-wider mb-1">Calisthenics Plan</p>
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
              <button onClick={() => exportCalisthenicsPlanPdf(plan)} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700/60 rounded-t-xl">
                <FileText className="h-4 w-4 text-red-400" /> PDF
              </button>
              <button onClick={() => exportCalisthenicsPlanCsv(plan)} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700/60 rounded-b-xl">
                <FileSpreadsheet className="h-4 w-4 text-green-400" /> CSV
              </button>
            </div>
          </div>
          <button
            onClick={regenerate}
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
          { label: 'Level', value: plan.level },
          { label: 'Days/week', value: `${plan.daysPerWeek} days` },
          { label: 'Session length', value: plan.estimatedDuration },
        ].map(({ label, value }) => (
          <div key={label} className="card-sm">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-sm font-semibold text-white mt-0.5">{value}</p>
          </div>
        ))}
      </div>

      {/* Equipment banner */}
      {plan.equipment?.length > 0 && (
        <div className="bg-violet-500/5 border border-violet-500/20 rounded-xl px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-violet-400 shrink-0">Equipment needed:</span>
          {plan.equipment.map(e => (
            <span key={e} className="badge bg-violet-500/10 text-violet-300 text-xs">{e}</span>
          ))}
        </div>
      )}

      {/* My Plans manager */}
      {allPlans.length >= 1 && (
        <div className="card">
          <button
            className="w-full flex items-center justify-between"
            onClick={() => setShowManage(m => !m)}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="h-4 w-4 text-violet-400" />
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
                    p.is_active ? 'bg-violet-500/10 border border-violet-500/30' : 'bg-gray-800/50'
                  }`}
                >
                  {renamingId === p.id ? (
                    <>
                      <input
                        className="flex-1 bg-gray-900 border border-violet-500 rounded-lg px-2 py-1 text-sm text-white focus:outline-none min-w-0"
                        value={renameValue}
                        autoFocus
                        onChange={e => setRenameValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') renamePlan(p.id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                      />
                      <button onClick={() => renamePlan(p.id)} className="text-xs text-violet-400 hover:text-violet-300 font-medium px-2 py-1 bg-violet-500/10 rounded-lg shrink-0">Save</button>
                      <button onClick={() => setRenamingId(null)} className="text-gray-500 hover:text-gray-300 shrink-0"><X className="h-3.5 w-3.5" /></button>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{p.customName || p.planName}</p>
                        <p className="text-xs text-gray-500">
                          {p.level} · {p.daysPerWeek} days/wk · {new Date(p.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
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
                        <span className="badge bg-violet-500/20 text-violet-400 shrink-0">Active</span>
                      ) : (
                        <button
                          onClick={() => activatePlan(p.id)}
                          className="text-xs text-violet-400 hover:text-violet-300 shrink-0 font-medium"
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
        {(['schedule', 'skills', 'tips'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-3 text-sm font-medium capitalize transition-all border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-violet-500 text-violet-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab === 'schedule' ? '📅 Weekly Schedule' : tab === 'skills' ? '⚡ Skill Work' : '💡 Tips & Progression'}
          </button>
        ))}
      </div>

      {/* Schedule tab */}
      {activeTab === 'schedule' && (
        <div className="space-y-4">
          {plan.weeklySchedule?.map((day, i) => (
            <DayCard key={i} day={day} dayIdx={i} />
          ))}

          {plan.restDayActivities?.length > 0 && (
            <div className="card border-dashed border-gray-700">
              <h3 className="text-sm font-semibold text-gray-400 mb-3">☁️ Rest Day Activities</h3>
              <div className="flex flex-wrap gap-2">
                {plan.restDayActivities.map((act, i) => (
                  <span key={i} className="badge bg-gray-800 text-gray-400 border border-gray-700">{act}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Skill Work tab */}
      {activeTab === 'skills' && (
        <div className="space-y-4">
          <div className="card">
            <h3 className="text-sm font-semibold text-violet-400 mb-1 flex items-center gap-2">
              <Zap className="h-4 w-4" /> Skill Progressions
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Practice these daily — skill work is low-fatigue and can be done even on rest days. These are the hallmarks of calisthenics mastery.
            </p>
            <div className="space-y-3">
              {plan.skillWork?.map((skill, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="w-6 h-6 bg-violet-500/10 text-violet-400 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-sm text-gray-300 leading-relaxed">{skill}</p>
                </div>
              ))}
              {(!plan.skillWork || plan.skillWork.length === 0) && (
                <p className="text-sm text-gray-500 italic">No specific skill work in this plan — focus on perfecting each exercise's form first.</p>
              )}
            </div>
          </div>

          <div className="card bg-violet-500/5 border-violet-500/20">
            <h3 className="text-sm font-semibold text-violet-400 mb-2">📈 How to progress in calisthenics</h3>
            <div className="space-y-2 text-sm text-gray-300">
              <p><span className="text-green-400 font-medium">Regression</span> — If an exercise is too hard, use the "Too hard?" variation listed under each exercise.</p>
              <p><span className="text-orange-400 font-medium">Progression</span> — Once you can do all sets with perfect form, move to the "Too easy?" variation.</p>
              <p><span className="text-violet-400 font-medium">Tempo</span> — Add a 3-second negative (lowering phase) to make any exercise harder without changing the movement.</p>
            </div>
          </div>
        </div>
      )}

      {/* Tips tab */}
      {activeTab === 'tips' && (
        <div className="space-y-5">
          <div className="card">
            <h3 className="text-sm font-semibold text-violet-400 mb-4 flex items-center gap-2">
              <Target className="h-4 w-4" /> General Tips
            </h3>
            <div className="space-y-3">
              {plan.generalTips?.map((tip, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="w-5 h-5 bg-violet-500/10 text-violet-400 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-sm text-gray-300 leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>
          </div>

          {plan.progressionAdvice && (
            <div className="card bg-violet-500/5 border-violet-500/20">
              <h3 className="text-sm font-semibold text-violet-400 mb-2 flex items-center gap-2">
                <PersonStanding className="h-4 w-4" /> Progression Advice
              </h3>
              <p className="text-sm text-gray-300 leading-relaxed">{plan.progressionAdvice}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
