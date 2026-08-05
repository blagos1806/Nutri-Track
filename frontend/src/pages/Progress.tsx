import { useEffect, useState } from 'react';
import { progressAPI } from '../services/api';
import { ProgressEntry, ProgressStats } from '../types';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  TrendingUp, Flame, Droplets, Calendar, Loader2,
  CheckCircle, XCircle, Edit2
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, BarChart, Bar, Cell
} from 'recharts';

const MOODS = [
  { value: 'great',   label: '😁 Great',   color: '#10b981' },
  { value: 'good',    label: '🙂 Good',    color: '#3b82f6' },
  { value: 'okay',    label: '😐 Okay',    color: '#f59e0b' },
  { value: 'tired',   label: '😴 Tired',   color: '#8b5cf6' },
  { value: 'bad',     label: '😞 Bad',     color: '#ef4444' },
];

const ENERGY_LABELS = ['—', '💀 Low', '😓 Low-med', '😐 Medium', '💪 High', '🔥 Max'];

function StatBadge({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <div className={`card-sm flex items-center gap-3 border-l-2 ${color}`}>
      <div className="text-gray-400">{icon}</div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="font-bold text-white text-lg">{value}</p>
      </div>
    </div>
  );
}

export default function Progress() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [entries, setEntries] = useState<ProgressEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [logForm, setLogForm] = useState({
    date: new Date().toISOString().split('T')[0],
    weight: '',
    workout_completed: false,
    water_intake: '',
    mood: '',
    energy_level: 3,
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [editMode, setEditMode] = useState(false);

  async function loadData() {
    try {
      const [statsRes, entriesRes] = await Promise.all([
        progressAPI.getStats(),
        progressAPI.getEntries(60),
      ]);
      setStats(statsRes.data.stats);
      setEntries(entriesRes.data.entries);
    } catch { /**/ } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  async function submitLog(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await progressAPI.log({
        date: logForm.date,
        weight: logForm.weight ? parseFloat(logForm.weight) : undefined,
        workout_completed: logForm.workout_completed,
        water_intake: logForm.water_intake ? parseFloat(logForm.water_intake) : undefined,
        mood: logForm.mood || undefined,
        energy_level: logForm.energy_level,
        notes: logForm.notes || undefined,
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      await loadData();
      setLogForm(f => ({ ...f, weight: '', water_intake: '', mood: '', notes: '', workout_completed: false, energy_level: 3 }));
    } catch { /**/ } finally {
      setSubmitting(false);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center min-h-64">
      <LoadingSpinner size="lg" />
    </div>
  );

  // Chart data
  const weightChartData = entries
    .filter(e => e.weight !== null)
    .slice(0, 30)
    .reverse()
    .map(e => ({
      date: new Date(e.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      weight: e.weight,
    }));

  const workoutChartData = entries
    .slice(0, 14)
    .reverse()
    .map(e => ({
      date: new Date(e.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      completed: e.workout_completed,
    }));

  const CustomWeightTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) => {
    if (active && payload?.length) {
      return (
        <div className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm">
          <p className="text-gray-400">{label}</p>
          <p className="text-brand-400 font-semibold">{payload[0].value} {profile?.weight_unit || 'kg'}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <p className="text-xs text-brand-400 font-semibold uppercase tracking-wider mb-1">Progress Tracker</p>
        <h1 className="text-2xl font-bold text-white">Your Journey</h1>
        <p className="text-gray-400 text-sm mt-1">Track your daily progress and see how far you've come</p>
      </div>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatBadge icon={<Flame className="h-5 w-5" />} label="Current streak" value={`${stats.streak} days`} color="border-orange-500" />
          <StatBadge icon={<TrendingUp className="h-5 w-5" />} label="Workouts (30d)" value={stats.workoutsCompleted} color="border-blue-500" />
          <StatBadge icon={<Calendar className="h-5 w-5" />} label="Entries logged" value={stats.totalEntries} color="border-violet-500" />
          <StatBadge
            icon={<Droplets className="h-5 w-5" />}
            label="Current weight"
            value={stats.latestWeight ? `${stats.latestWeight} ${profile?.weight_unit || 'kg'}` : '—'}
            color="border-brand-500"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weight chart */}
        <div className="card lg:col-span-2">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-brand-400" /> Weight Over Time
          </h2>
          {weightChartData.length >= 2 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={weightChartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="wGrad2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis domain={['auto', 'auto']} tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip content={<CustomWeightTooltip />} />
                <Area type="monotone" dataKey="weight" stroke="#10b981" strokeWidth={2} fill="url(#wGrad2)" dot={{ fill: '#10b981', r: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-52 flex items-center justify-center text-gray-600 text-sm text-center">
              Log your weight at least twice to see your progress chart
            </div>
          )}
        </div>

        {/* Workout activity */}
        <div className="card">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <Flame className="h-4 w-4 text-orange-400" /> Workout Activity (14d)
          </h2>
          {workoutChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={workoutChartData} margin={{ top: 5, right: 0, left: -30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 10 }} interval={2} />
                <YAxis hide />
                <Tooltip
                  content={({ active, payload, label }) =>
                    active && payload ? (
                      <div className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm">
                        <p className="text-gray-400">{label}</p>
                        <p className={payload[0]?.value ? 'text-brand-400' : 'text-red-400'}>
                          {payload[0]?.value ? '✓ Workout done' : '✗ Rest day'}
                        </p>
                      </div>
                    ) : null
                  }
                />
                <Bar dataKey="completed" radius={[4, 4, 0, 0]}>
                  {workoutChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.completed ? '#10b981' : '#374151'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-52 flex items-center justify-center text-gray-600 text-sm text-center">
              Start logging workouts to see your activity
            </div>
          )}
        </div>
      </div>

      {/* Log form */}
      <div className="card">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Edit2 className="h-4 w-4 text-brand-400" /> Log Progress
          </h2>
          {success && (
            <div className="flex items-center gap-1.5 text-brand-400 text-sm">
              <CheckCircle className="h-4 w-4" /> Saved!
            </div>
          )}
        </div>

        <form onSubmit={submitLog} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="label">Date</label>
              <input className="input" type="date" value={logForm.date}
                onChange={e => setLogForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div>
              <label className="label">Weight ({profile?.weight_unit || 'kg'})</label>
              <input className="input" type="number" step="0.1" placeholder="70.5"
                value={logForm.weight} onChange={e => setLogForm(f => ({ ...f, weight: e.target.value }))} />
            </div>
            <div>
              <label className="label">Water intake (L)</label>
              <input className="input" type="number" step="0.1" placeholder="2.0"
                value={logForm.water_intake} onChange={e => setLogForm(f => ({ ...f, water_intake: e.target.value }))} />
            </div>
            <div>
              <label className="label">Workout done?</label>
              <button
                type="button"
                onClick={() => setLogForm(f => ({ ...f, workout_completed: !f.workout_completed }))}
                className={`w-full h-[46px] rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                  logForm.workout_completed
                    ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                    : 'border-gray-700 bg-gray-800 text-gray-400'
                }`}
              >
                {logForm.workout_completed
                  ? <><CheckCircle className="h-4 w-4" /> Yes, completed!</>
                  : <><XCircle className="h-4 w-4" /> No workout</>
                }
              </button>
            </div>
          </div>

          {/* Mood */}
          <div>
            <label className="label">Mood</label>
            <div className="flex flex-wrap gap-2">
              {MOODS.map(m => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setLogForm(f => ({ ...f, mood: f.mood === m.value ? '' : m.value }))}
                  className={`px-3 py-2 rounded-xl border text-sm transition-all ${
                    logForm.mood === m.value
                      ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                      : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Energy level */}
          <div>
            <label className="label">
              Energy level: <span className="text-brand-400 font-semibold">{ENERGY_LABELS[logForm.energy_level]}</span>
            </label>
            <input type="range" min={1} max={5} value={logForm.energy_level}
              onChange={e => setLogForm(f => ({ ...f, energy_level: parseInt(e.target.value) }))}
              className="w-full accent-brand-500" />
            <div className="flex justify-between text-xs text-gray-600 mt-1">
              <span>Low</span><span>Medium</span><span>High</span>
            </div>
          </div>

          <div>
            <label className="label">Notes (optional)</label>
            <textarea
              className="input resize-none"
              rows={2}
              placeholder="How did your training go? Any observations?"
              value={logForm.notes}
              onChange={e => setLogForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
            {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : 'Save entry'}
          </button>
        </form>
      </div>

      {/* Recent entries */}
      {entries.length > 0 && (
        <div className="card">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-brand-400" /> Recent Entries
          </h2>
          <div className="space-y-2">
            {entries.slice(0, 10).map(entry => (
              <div key={entry.id} className="flex items-center gap-4 py-2.5 border-b border-gray-800 last:border-0">
                <div className="text-center min-w-[52px]">
                  <p className="text-xs text-gray-500">{new Date(entry.date).toLocaleDateString('en', { month: 'short' })}</p>
                  <p className="text-lg font-bold text-white">{new Date(entry.date).getDate()}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  {entry.weight && (
                    <span className="badge bg-brand-500/10 text-brand-400">⚖️ {entry.weight} {profile?.weight_unit || 'kg'}</span>
                  )}
                  <span className={`badge ${entry.workout_completed ? 'bg-blue-500/10 text-blue-400' : 'bg-gray-800 text-gray-600'}`}>
                    {entry.workout_completed ? '💪 Workout done' : '— No workout'}
                  </span>
                  {entry.water_intake && (
                    <span className="badge bg-cyan-500/10 text-cyan-400">💧 {entry.water_intake}L</span>
                  )}
                  {entry.mood && (
                    <span className="badge bg-violet-500/10 text-violet-400">
                      {MOODS.find(m => m.value === entry.mood)?.label || entry.mood}
                    </span>
                  )}
                  {entry.notes && (
                    <span className="text-xs text-gray-500 italic truncate max-w-xs">"{entry.notes}"</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


