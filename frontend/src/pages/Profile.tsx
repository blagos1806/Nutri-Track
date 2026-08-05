import { useState, useEffect } from 'react';
import { userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { ObjectiveKey, ActivityLevel, FitnessLevel, DietaryRestriction, MuscleGroup } from '../types';
import { Save, Loader2, User } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const OBJECTIVES: { key: ObjectiveKey; label: string; emoji: string }[] = [
  { key: 'lose_weight',          label: 'Lose Weight',          emoji: '🔥' },
  { key: 'gain_muscle',          label: 'Build Muscle',         emoji: '💪' },
  { key: 'maintain_weight',      label: 'Maintain Weight',      emoji: '⚖️' },
  { key: 'improve_endurance',    label: 'Improve Endurance',    emoji: '🏃' },
  { key: 'improve_flexibility',  label: 'Improve Flexibility',  emoji: '🧘' },
  { key: 'general_fitness',      label: 'General Fitness',      emoji: '✨' },
  { key: 'athletic_performance', label: 'Athletic Performance', emoji: '🏆' },
];

const ACTIVITY_LEVELS: { key: ActivityLevel; label: string; desc: string }[] = [
  { key: 'sedentary',   label: 'Sedentary',   desc: 'Little to no exercise' },
  { key: 'light',       label: 'Light',       desc: '1–2 days/week' },
  { key: 'moderate',    label: 'Moderate',    desc: '3–4 days/week' },
  { key: 'active',      label: 'Active',      desc: '5–6 days/week' },
  { key: 'very_active', label: 'Very Active', desc: 'Physical job + daily exercise' },
];

const FITNESS_LEVELS: { key: FitnessLevel; label: string }[] = [
  { key: 'beginner',     label: 'Beginner' },
  { key: 'intermediate', label: 'Intermediate' },
  { key: 'advanced',     label: 'Advanced' },
];

const DIETARY_RESTRICTIONS: { key: DietaryRestriction; label: string }[] = [
  { key: 'vegan',       label: 'Vegan' },
  { key: 'vegetarian',  label: 'Vegetarian' },
  { key: 'gluten_free', label: 'Gluten-free' },
  { key: 'dairy_free',  label: 'Dairy-free' },
  { key: 'keto',        label: 'Keto' },
  { key: 'halal',       label: 'Halal' },
  { key: 'kosher',      label: 'Kosher' },
];

const MUSCLE_GROUPS: { key: MuscleGroup; label: string; emoji: string }[] = [
  { key: 'chest',     label: 'Chest',     emoji: '🏋️' },
  { key: 'back',      label: 'Back',      emoji: '🔗' },
  { key: 'shoulders', label: 'Shoulders', emoji: '🦾' },
  { key: 'triceps',   label: 'Triceps',   emoji: '💪' },
  { key: 'biceps',    label: 'Biceps',    emoji: '🤸' },
  { key: 'legs',      label: 'Legs',      emoji: '🦵' },
  { key: 'glutes',    label: 'Glutes',    emoji: '🍑' },
  { key: 'core',      label: 'Core',      emoji: '🎯' },
  { key: 'abs',       label: 'Abs',       emoji: '🧱' },
  { key: 'cardio',    label: 'Cardio',    emoji: '❤️' },
];

interface FormState {
  name: string;
  age: string;
  gender: 'male' | 'female' | 'other' | '';
  weight: string;
  weight_unit: 'kg' | 'lbs';
  height: string;
  height_unit: 'cm' | 'in';
  objectives: ObjectiveKey[];
  session_duration: number;
  fitness_level: FitnessLevel | '';
  activity_level: ActivityLevel | '';
  days_per_week: number;
  muscle_groups: MuscleGroup[];
  muscle_groups_per_day: number;
  dietary_restrictions: DietaryRestriction[];
}

export default function ProfilePage() {
  const { profile, user, refreshProfile } = useAuth();
  const { success, error: toastError } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>({
    name: '',
    age: '',
    gender: '',
    weight: '',
    weight_unit: 'kg',
    height: '',
    height_unit: 'cm',
    objectives: [],
    session_duration: 45,
    fitness_level: '',
    activity_level: '',
    days_per_week: 3,
    muscle_groups: [],
    muscle_groups_per_day: 2,
    dietary_restrictions: [],
  });

  useEffect(() => {
    if (profile) {
      setForm({
        name: user?.name ?? profile.name ?? '',
        age: profile.age != null ? String(profile.age) : '',
        gender: profile.gender ?? '',
        weight: profile.weight != null ? String(profile.weight) : '',
        weight_unit: profile.weight_unit ?? 'kg',
        height: profile.height != null ? String(profile.height) : '',
        height_unit: profile.height_unit ?? 'cm',
        objectives: profile.objectives ?? [],
        session_duration: profile.session_duration ?? 45,
        fitness_level: profile.fitness_level ?? '',
        activity_level: profile.activity_level ?? '',
        days_per_week: profile.days_per_week ?? 3,
        muscle_groups: profile.muscle_groups ?? [],
        muscle_groups_per_day: profile.muscle_groups_per_day ?? 2,
        dietary_restrictions: profile.dietary_restrictions ?? [],
      });
    }
  }, [profile, user]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  function toggleMuscle(key: MuscleGroup) {
    setForm(prev => ({
      ...prev,
      muscle_groups: prev.muscle_groups.includes(key)
        ? prev.muscle_groups.filter(m => m !== key)
        : [...prev.muscle_groups, key],
    }));
  }

  function toggleObjective(key: ObjectiveKey) {
    setForm(prev => {
      if (prev.objectives.includes(key))
        return { ...prev, objectives: prev.objectives.filter(o => o !== key) };
      if (prev.objectives.length >= 2) return prev;
      return { ...prev, objectives: [...prev.objectives, key] };
    });
  }

  function toggleRestriction(key: DietaryRestriction) {
    setForm(prev => ({
      ...prev,
      dietary_restrictions: prev.dietary_restrictions.includes(key)
        ? prev.dietary_restrictions.filter(r => r !== key)
        : [...prev.dietary_restrictions, key],
    }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await userAPI.updateProfile({
        name: form.name || undefined,
        age: form.age ? parseInt(form.age) : undefined,
        gender: form.gender || undefined,
        weight: form.weight ? parseFloat(form.weight) : undefined,
        weight_unit: form.weight_unit,
        height: form.height ? parseFloat(form.height) : undefined,
        height_unit: form.height_unit,
        objectives: form.objectives,
        session_duration: form.session_duration,
        fitness_level: form.fitness_level || undefined,
        activity_level: form.activity_level || undefined,
        days_per_week: form.days_per_week,
        muscle_groups: form.muscle_groups,
        muscle_groups_per_day: form.muscle_groups_per_day,
        dietary_restrictions: form.dietary_restrictions,
      });
      await refreshProfile();
      success('Profile saved!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to save profile';
      toastError(msg);
    } finally {
      setSaving(false);
    }
  }

  if (!profile) return (
    <div className="flex items-center justify-center min-h-64">
      <LoadingSpinner size="lg" />
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-brand-400 font-semibold uppercase tracking-wider mb-1">Settings</p>
          <h1 className="text-2xl font-bold text-white">My Profile</h1>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary flex items-center gap-2 shrink-0"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>

      {/* Personal Info */}
      <div className="card space-y-4">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <User className="h-4 w-4 text-brand-400" /> Personal Info
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Display Name</label>
            <input
              className="input w-full"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Email (read-only)</label>
            <input className="input w-full opacity-50 cursor-not-allowed" value={profile.email} disabled />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Age</label>
            <input
              type="number"
              className="input w-full"
              value={form.age}
              onChange={e => set('age', e.target.value)}
              placeholder="e.g. 28"
              min={10}
              max={110}
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-2">Gender</label>
            <div className="flex gap-2">
              {(['male', 'female', 'other'] as const).map(g => (
                <button
                  key={g}
                  onClick={() => set('gender', g)}
                  className={`flex-1 py-2 rounded-xl text-xs font-medium capitalize transition-all border ${
                    form.gender === g
                      ? 'bg-brand-500 border-brand-500 text-white'
                      : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Body Stats */}
      <div className="card space-y-4">
        <h2 className="text-sm font-semibold text-white">📏 Body Stats</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Weight</label>
            <div className="flex gap-2">
              <input
                type="number"
                className="input flex-1 min-w-0"
                value={form.weight}
                onChange={e => set('weight', e.target.value)}
                placeholder="e.g. 75"
              />
              <div className="flex rounded-xl overflow-hidden border border-gray-700">
                {(['kg', 'lbs'] as const).map(u => (
                  <button
                    key={u}
                    onClick={() => set('weight_unit', u)}
                    className={`px-3 text-xs font-medium transition-colors ${
                      form.weight_unit === u ? 'bg-brand-500 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                    }`}
                  >{u}</button>
                ))}
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Height</label>
            <div className="flex gap-2">
              <input
                type="number"
                className="input flex-1 min-w-0"
                value={form.height}
                onChange={e => set('height', e.target.value)}
                placeholder="e.g. 175"
              />
              <div className="flex rounded-xl overflow-hidden border border-gray-700">
                {(['cm', 'in'] as const).map(u => (
                  <button
                    key={u}
                    onClick={() => set('height_unit', u)}
                    className={`px-3 text-xs font-medium transition-colors ${
                      form.height_unit === u ? 'bg-brand-500 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                    }`}
                  >{u}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Goals & Training */}
      <div className="card space-y-5">
        <h2 className="text-sm font-semibold text-white">🎯 Goals &amp; Training</h2>

        <div>
          <p className="text-xs text-gray-400 mb-1">Primary Objective</p>
          <p className="text-xs text-gray-600 mb-2">Select up to 2{form.objectives.length > 0 && <span className="text-brand-400 font-semibold ml-1">({form.objectives.length}/2 selected)</span>}</p>
          <div className="grid grid-cols-2 gap-2">
            {OBJECTIVES.map(o => {
              const selected = form.objectives.includes(o.key);
              const atMax = form.objectives.length >= 2;
              return (
                <button
                  key={o.key}
                  onClick={() => toggleObjective(o.key)}
                  disabled={!selected && atMax}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-all border ${
                    selected
                      ? 'bg-brand-500/10 border-brand-500 text-brand-400'
                      : atMax
                      ? 'bg-gray-900/30 border-gray-800 text-gray-600 opacity-40 cursor-not-allowed'
                      : 'bg-gray-800/50 border-gray-700 text-gray-400 hover:border-gray-500'
                  }`}
                >
                  <span>{o.emoji}</span>
                  <span className="font-medium text-xs">{o.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs text-gray-400 mb-2">Fitness Level</p>
          <div className="flex gap-2">
            {FITNESS_LEVELS.map(f => (
              <button
                key={f.key}
                onClick={() => set('fitness_level', f.key)}
                className={`flex-1 py-2.5 rounded-xl text-xs font-medium transition-all border ${
                  form.fitness_level === f.key
                    ? 'bg-brand-500 border-brand-500 text-white'
                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs text-gray-400 mb-2">Activity Level</p>
          <div className="space-y-2">
            {ACTIVITY_LEVELS.map(a => (
              <button
                key={a.key}
                onClick={() => set('activity_level', a.key)}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 transition-all border text-left ${
                  form.activity_level === a.key
                    ? 'bg-brand-500/10 border-brand-500'
                    : 'bg-gray-800/50 border-gray-700 hover:border-gray-500'
                }`}
              >
                <span className={`text-sm font-medium ${form.activity_level === a.key ? 'text-brand-400' : 'text-white'}`}>{a.label}</span>
                <span className="text-xs text-gray-500">{a.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between mb-2">
            <p className="text-xs text-gray-400">Workout Days / Week</p>
            <p className="text-xs font-semibold text-brand-400">{form.days_per_week} days</p>
          </div>
          <input
            type="range"
            min={1} max={7} step={1}
            value={form.days_per_week}
            onChange={e => set('days_per_week', Number(e.target.value))}
            className="w-full accent-brand-500"
          />
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>1</span><span>7</span>
          </div>
        </div>

        <div>
          <p className="text-xs text-gray-400 mb-2">Preferred Session Length</p>
          <div className="flex gap-2 flex-wrap">
            {[30, 45, 60, 75, 90].map(d => (
              <button
                key={d}
                onClick={() => set('session_duration', d)}
                className={`flex-1 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                  form.session_duration === d
                    ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                    : 'border-gray-700 bg-gray-800/50 text-gray-400 hover:border-gray-500'
                }`}
              >
                {d} min
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Muscle Focus */}
      <div className="card space-y-4">
        <h2 className="text-sm font-semibold text-white">💪 Muscle Focus</h2>
        <p className="text-xs text-gray-500">Leave empty to train all muscle groups equally.</p>

        <div className="flex flex-wrap gap-2">
          {MUSCLE_GROUPS.map(m => {
            const active = form.muscle_groups.includes(m.key);
            return (
              <button
                key={m.key}
                onClick={() => toggleMuscle(m.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                  active
                    ? 'bg-violet-500/10 border-violet-500 text-violet-400'
                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                <span>{m.emoji}</span> {m.label}
              </button>
            );
          })}
        </div>

        {form.muscle_groups.length > 0 && (
          <div>
            <div className="flex justify-between mb-2">
              <p className="text-xs text-gray-400">Groups trained per day</p>
              <p className="text-xs font-semibold text-violet-400">{form.muscle_groups_per_day}</p>
            </div>
            <input
              type="range"
              min={1} max={Math.min(4, form.muscle_groups.length)} step={1}
              value={form.muscle_groups_per_day}
              onChange={e => set('muscle_groups_per_day', Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </div>
        )}
      </div>

      {/* Dietary Preferences */}
      <div className="card space-y-4">
        <h2 className="text-sm font-semibold text-white">🥗 Dietary Preferences</h2>
        <div className="flex flex-wrap gap-2">
          {DIETARY_RESTRICTIONS.map(r => {
            const active = form.dietary_restrictions.includes(r.key);
            return (
              <button
                key={r.key}
                onClick={() => toggleRestriction(r.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                  active
                    ? 'bg-orange-500/10 border-orange-500 text-orange-400'
                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Save button (bottom) */}
      <div className="flex justify-end pb-4">
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary flex items-center gap-2"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
