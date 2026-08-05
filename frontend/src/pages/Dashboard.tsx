import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, Scale, Flame, Droplets, Dumbbell, Apple,
  TrendingUp, Zap, ChevronRight, Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { progressAPI } from '../services/api';
import { ProgressStats } from '../types';
import StatCard from '../components/StatCard';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Area, AreaChart
} from 'recharts';

function calcBMI(weight: number, height: number, wUnit: string, hUnit: string) {
  const kg = wUnit === 'lbs' ? weight * 0.453592 : weight;
  const m = (hUnit === 'in' ? height * 2.54 : height) / 100;
  return +(kg / (m * m)).toFixed(1);
}

function bmiCategory(bmi: number) {
  if (bmi < 18.5) return { label: 'Underweight', color: 'text-blue-400' };
  if (bmi < 25)   return { label: 'Healthy',     color: 'text-brand-400' };
  if (bmi < 30)   return { label: 'Overweight',  color: 'text-yellow-400' };
  return                  { label: 'Obese',       color: 'text-red-400' };
}

function calcTDEE(profile: { weight: number; weight_unit: string; height: number; height_unit: string; gender: string | null; age: number | null; activity_level: string | null }) {
  const wKg = profile.weight_unit === 'lbs' ? profile.weight * 0.453592 : profile.weight;
  const hCm = profile.height_unit === 'in' ? profile.height * 2.54 : profile.height;
  const age = profile.age || 25;
  let bmr = profile.gender === 'female'
    ? 10 * wKg + 6.25 * hCm - 5 * age - 161
    : 10 * wKg + 6.25 * hCm - 5 * age + 5;
  const mults: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };
  return Math.round(bmr * (mults[profile.activity_level || 'moderate'] || 1.55));
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) => {
  if (active && payload?.length) {
    return (
      <div className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm">
        <p className="text-gray-400">{label}</p>
        <p className="text-brand-400 font-semibold">{payload[0].value} kg</p>
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const { user, profile } = useAuth();
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [weightHistory, setWeightHistory] = useState<{ date: string; weight: number | null }[]>([]);
  const [logLoading, setLogLoading] = useState(false);
  const [logForm, setLogForm] = useState({ weight: '', workout_completed: false, water_intake: '', notes: '' });
  const [logSuccess, setLogSuccess] = useState(false);

  useEffect(() => {
    progressAPI.getStats().then((res) => {
      setStats(res.data.stats);
      setWeightHistory(res.data.weightHistory || []);
    }).catch(() => {});
  }, []);

  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 12 ? 'Good morning' : greetingHour < 18 ? 'Good afternoon' : 'Good evening';

  const bmi = profile?.weight && profile?.height
    ? calcBMI(profile.weight, profile.height, profile.weight_unit, profile.height_unit)
    : null;
  const bmiInfo = bmi ? bmiCategory(bmi) : null;
  const tdee = profile?.weight && profile?.height ? calcTDEE(profile as Parameters<typeof calcTDEE>[0]) : null;

  const chartData = weightHistory
    .filter(e => e.weight !== null)
    .map(e => ({
      date: new Date(e.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      weight: e.weight,
    }));

  async function submitLog(e: React.FormEvent) {
    e.preventDefault();
    setLogLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      await progressAPI.log({
        date: today,
        weight: logForm.weight ? parseFloat(logForm.weight) : undefined,
        workout_completed: logForm.workout_completed,
        water_intake: logForm.water_intake ? parseFloat(logForm.water_intake) : undefined,
        notes: logForm.notes || undefined,
      });
      setLogSuccess(true);
      setLogForm({ weight: '', workout_completed: false, water_intake: '', notes: '' });
      const res = await progressAPI.getStats();
      setStats(res.data.stats);
      setWeightHistory(res.data.weightHistory || []);
      setTimeout(() => setLogSuccess(false), 3000);
    } catch { /**/ } finally {
      setLogLoading(false);
    }
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">
          {greeting}, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-gray-400 mt-1">
          {new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Daily Calories"
          value={tdee ? `${tdee} kcal` : '—'}
          sub="TDEE estimate"
          icon={<Flame className="h-5 w-5" />}
          color="orange"
        />
        <StatCard
          label="BMI"
          value={bmi ?? '—'}
          sub={bmiInfo?.label}
          icon={<Scale className="h-5 w-5" />}
          color="blue"
        />
        <StatCard
          label="Workout Streak"
          value={stats ? `${stats.streak} days` : '—'}
          sub="Keep it up!"
          icon={<Zap className="h-5 w-5" />}
          color="purple"
        />
        <StatCard
          label="This Month"
          value={stats ? `${stats.workoutsCompleted} workouts` : '—'}
          sub="Logged in past 30 days"
          icon={<Activity className="h-5 w-5" />}
          color="green"
          trend={stats?.weightChange}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weight chart */}
        <div className="card lg:col-span-2">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-brand-400" /> Weight History
          </h2>
          {chartData.length >= 2 ? (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 11 }} />
                <YAxis domain={['auto', 'auto']} tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="weight" stroke="#10b981" strokeWidth={2} fill="url(#wGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-gray-600 text-sm">
              Log your weight daily to see your progress chart here
            </div>
          )}
        </div>

        {/* Quick log */}
        <div className="card">
          <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5 text-brand-400" /> Today's Log
          </h2>
          {stats?.hasLoggedToday && !logSuccess ? (
            <div className="text-center py-6">
              <div className="text-3xl mb-2">✅</div>
              <p className="text-sm text-gray-400">Already logged today!</p>
              <p className="text-xs text-gray-600 mt-1">Come back tomorrow</p>
            </div>
          ) : logSuccess ? (
            <div className="text-center py-6">
              <div className="text-3xl mb-2">🎉</div>
              <p className="text-sm text-brand-400 font-medium">Logged successfully!</p>
            </div>
          ) : (
            <form onSubmit={submitLog} className="space-y-3">
              <div>
                <label className="label text-xs">Weight ({profile?.weight_unit || 'kg'})</label>
                <input className="input text-sm py-2" type="number" step="0.1" placeholder="70.5"
                  value={logForm.weight} onChange={e => setLogForm(f => ({ ...f, weight: e.target.value }))} />
              </div>
              <div>
                <label className="label text-xs">Water intake (L)</label>
                <input className="input text-sm py-2" type="number" step="0.1" placeholder="2.0"
                  value={logForm.water_intake} onChange={e => setLogForm(f => ({ ...f, water_intake: e.target.value }))} />
              </div>
              <div>
                <label className="label text-xs">Notes (optional)</label>
                <input className="input text-sm py-2" type="text" placeholder="How did you feel?"
                  value={logForm.notes} onChange={e => setLogForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="flex items-center gap-3 py-1">
                <button
                  type="button"
                  onClick={() => setLogForm(f => ({ ...f, workout_completed: !f.workout_completed }))}
                  className={`w-10 h-6 rounded-full transition-all duration-200 relative ${logForm.workout_completed ? 'bg-brand-500' : 'bg-gray-700'}`}
                >
                  <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-200 ${logForm.workout_completed ? 'left-4' : 'left-0.5'}`} />
                </button>
                <span className="text-sm text-gray-400">Workout completed</span>
              </div>
              <button type="submit" className="btn-primary w-full text-sm py-2.5 flex items-center justify-center gap-2" disabled={logLoading}>
                {logLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save log
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link to="/workout" className="card group hover:border-blue-500/30 hover:bg-blue-500/5 transition-all duration-200 flex items-center gap-4">
          <div className="bg-blue-500/10 p-3 rounded-xl group-hover:bg-blue-500/20 transition-colors">
            <Dumbbell className="h-6 w-6 text-blue-400" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-white">Workout Plan</p>
            <p className="text-sm text-gray-500">View your training schedule</p>
          </div>
          <ChevronRight className="h-5 w-5 text-gray-600 group-hover:text-blue-400 transition-colors" />
        </Link>

        <Link to="/diet" className="card group hover:border-orange-500/30 hover:bg-orange-500/5 transition-all duration-200 flex items-center gap-4">
          <div className="bg-orange-500/10 p-3 rounded-xl group-hover:bg-orange-500/20 transition-colors">
            <Apple className="h-6 w-6 text-orange-400" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-white">Diet Plan</p>
            <p className="text-sm text-gray-500">Today's meals & macros</p>
          </div>
          <ChevronRight className="h-5 w-5 text-gray-600 group-hover:text-orange-400 transition-colors" />
        </Link>
      </div>

      {/* Profile tip if incomplete */}
      {profile && (!profile.weight || !profile.height) && (
        <div className="bg-brand-500/10 border border-brand-500/20 rounded-2xl p-5 flex items-start gap-4">
          <Droplets className="h-5 w-5 text-brand-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-brand-400">Complete your profile</p>
            <p className="text-sm text-gray-400 mt-0.5">Add your body stats to get more accurate stats and calorie targets.</p>
          </div>
        </div>
      )}
    </div>
  );
}
