import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { userAPI, plansAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Leaf, ChevronRight, ChevronLeft, Check, Loader2 } from 'lucide-react';
import { ObjectiveKey, ActivityLevel, FitnessLevel, DietaryRestriction, MuscleGroup } from '../types';

const OBJECTIVES: { key: ObjectiveKey; label: string; emoji: string; desc: string }[] = [
  { key: 'lose_weight',          label: 'Lose Weight',           emoji: '🔥', desc: 'Burn fat and slim down' },
  { key: 'gain_muscle',          label: 'Build Muscle',          emoji: '💪', desc: 'Get stronger and bigger' },
  { key: 'maintain_weight',      label: 'Maintain Weight',       emoji: '⚖️', desc: 'Stay where you are' },
  { key: 'improve_endurance',    label: 'Improve Endurance',     emoji: '🏃', desc: 'Run farther, last longer' },
  { key: 'improve_flexibility',  label: 'Improve Flexibility',   emoji: '🧘', desc: 'Move better, feel better' },
  { key: 'general_fitness',      label: 'General Fitness',       emoji: '✨', desc: 'All-round health & wellness' },
  { key: 'athletic_performance', label: 'Athletic Performance',  emoji: '🏆', desc: 'Peak sport performance' },
];

const ACTIVITY_LEVELS: { key: ActivityLevel; label: string; desc: string }[] = [
  { key: 'sedentary',   label: 'Sedentary',   desc: 'Little to no exercise' },
  { key: 'light',       label: 'Light',       desc: '1–2 days/week' },
  { key: 'moderate',    label: 'Moderate',    desc: '3–4 days/week' },
  { key: 'active',      label: 'Active',      desc: '5–6 days/week' },
  { key: 'very_active', label: 'Very Active', desc: 'Physical job + daily exercise' },
];

const FITNESS_LEVELS: { key: FitnessLevel; label: string; desc: string }[] = [
  { key: 'beginner',     label: 'Beginner',     desc: 'New to exercise or returning after long break' },
  { key: 'intermediate', label: 'Intermediate', desc: '6+ months of consistent training' },
  { key: 'advanced',     label: 'Advanced',     desc: '2+ years of dedicated training' },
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

const STEPS = ['Personal', 'Body Stats', 'Goal', 'Training', 'Diet', 'Ready!'];

interface FormState {
  gender: 'male' | 'female' | 'other' | '';
  age: string;
  weight: string;
  weight_unit: 'kg' | 'lbs';
  height: string;
  height_unit: 'cm' | 'in';
  objectives: ObjectiveKey[];
  session_duration: number;
  fitness_level: FitnessLevel | '';
  activity_level: ActivityLevel | '';
  days_per_week: number;
  dietary_restrictions: DietaryRestriction[];
  muscle_groups: MuscleGroup[];       // empty = train all
  muscle_groups_per_day: number;      // 1–4
}

export default function Onboarding() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState<FormState>({
    gender: '',
    age: '',
    weight: '',
    weight_unit: 'kg',
    height: '',
    height_unit: 'cm',
    objectives: [],
    session_duration: 45,
    fitness_level: '',
    activity_level: '',
    days_per_week: 3,
    dietary_restrictions: [],
    muscle_groups: [],
    muscle_groups_per_day: 2,
  });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleRestriction(key: DietaryRestriction) {
    setForm((prev) => ({
      ...prev,
      dietary_restrictions: prev.dietary_restrictions.includes(key)
        ? prev.dietary_restrictions.filter((r) => r !== key)
        : [...prev.dietary_restrictions, key],
    }));
  }

  function toggleMuscleGroup(key: MuscleGroup) {
    setForm((prev) => {
      const selected = prev.muscle_groups.includes(key)
        ? prev.muscle_groups.filter((g) => g !== key)
        : [...prev.muscle_groups, key];
      const maxPerDay = Math.min(4, Math.max(1, selected.length));
      return {
        ...prev,
        muscle_groups: selected,
        muscle_groups_per_day: Math.max(1, Math.min(prev.muscle_groups_per_day, maxPerDay)),
      };
    });
  }

  function toggleObjective(key: ObjectiveKey) {
    setForm((prev) => {
      if (prev.objectives.includes(key))
        return { ...prev, objectives: prev.objectives.filter((o) => o !== key) };
      if (prev.objectives.length >= 2) return prev;
      return { ...prev, objectives: [...prev.objectives, key] };
    });
  }

  function canAdvance(): boolean {
    if (step === 0) return !!form.gender && !!form.age && parseInt(form.age) >= 13 && parseInt(form.age) <= 120;
    if (step === 1) return !!form.weight && !!form.height && parseFloat(form.weight) > 0 && parseFloat(form.height) > 0;
    if (step === 2) return form.objectives.length >= 1;
    if (step === 3) return !!form.fitness_level && !!form.activity_level;
    return true;
  }

  async function finish() {
    setError('');
    setLoading(true);
    try {
      await userAPI.updateProfile({
        age: parseInt(form.age),
        weight: parseFloat(form.weight),
        weight_unit: form.weight_unit,
        height: parseFloat(form.height),
        height_unit: form.height_unit,
        gender: form.gender,
        objectives: form.objectives,
        session_duration: form.session_duration,
        fitness_level: form.fitness_level,
        activity_level: form.activity_level,
        days_per_week: form.days_per_week,
        dietary_restrictions: form.dietary_restrictions,
        muscle_groups: form.muscle_groups,
        muscle_groups_per_day: form.muscle_groups_per_day,
        onboarding_completed: true,
      });

      // Generate plans in background
      await Promise.allSettled([
        plansAPI.generateWorkout(),
        plansAPI.generateDiet(),
      ]);

      await refreshProfile();
      navigate('/dashboard');
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="bg-brand-500 p-2.5 rounded-xl">
            <Leaf className="h-6 w-6 text-white" />
          </div>
          <span className="text-2xl font-bold text-white">NutriTrack</span>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-1.5 mb-8">
          {STEPS.map((label, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <div className={`h-1.5 w-full rounded-full transition-all duration-300 ${i <= step ? 'bg-brand-500' : 'bg-gray-800'}`} />
              <span className={`text-[10px] font-medium hidden sm:block ${i === step ? 'text-brand-400' : 'text-gray-600'}`}>{label}</span>
            </div>
          ))}
        </div>

        <div className="card animate-slide-up min-h-[420px] flex flex-col">
          {/* ─── Step 0: Personal ─── */}
          {step === 0 && (
            <div className="flex-1">
              <h2 className="text-xl font-bold text-white mb-1">Let's get to know you</h2>
              <p className="text-gray-400 text-sm mb-6">Basic info to personalise your experience</p>

              <div className="space-y-5">
                <div>
                  <label className="label">Gender</label>
                  <div className="grid grid-cols-3 gap-3">
                    {(['male', 'female', 'other'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => update('gender', g)}
                        className={`py-3 rounded-xl border text-sm font-medium capitalize transition-all ${
                          form.gender === g
                            ? 'bg-brand-500/10 border-brand-500 text-brand-400'
                            : 'border-gray-700 text-gray-400 hover:border-gray-600'
                        }`}
                      >
                        {g === 'male' ? '♂ Male' : g === 'female' ? '♀ Female' : '⚧ Other'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Age</label>
                  <input
                    className="input"
                    type="number"
                    placeholder="25"
                    min={13}
                    max={120}
                    value={form.age}
                    onChange={(e) => update('age', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ─── Step 1: Body Stats ─── */}
          {step === 1 && (
            <div className="flex-1">
              <h2 className="text-xl font-bold text-white mb-1">Your body stats</h2>
              <p className="text-gray-400 text-sm mb-6">Used to calculate your caloric needs and BMI</p>

              <div className="space-y-5">
                <div>
                  <label className="label">Weight</label>
                  <div className="flex gap-3">
                    <input
                      className="input flex-1"
                      type="number"
                      placeholder={form.weight_unit === 'kg' ? '70' : '154'}
                      step="0.1"
                      min={1}
                      value={form.weight}
                      onChange={(e) => update('weight', e.target.value)}
                    />
                    <div className="flex border border-gray-700 rounded-xl overflow-hidden">
                      {(['kg', 'lbs'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => update('weight_unit', u)}
                          className={`px-4 py-3 text-sm font-medium transition-all ${
                            form.weight_unit === u ? 'bg-brand-500 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="label">Height</label>
                  <div className="flex gap-3">
                    <input
                      className="input flex-1"
                      type="number"
                      placeholder={form.height_unit === 'cm' ? '175' : '69'}
                      step="0.5"
                      min={1}
                      value={form.height}
                      onChange={(e) => update('height', e.target.value)}
                    />
                    <div className="flex border border-gray-700 rounded-xl overflow-hidden">
                      {(['cm', 'in'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => update('height_unit', u)}
                          className={`px-4 py-3 text-sm font-medium transition-all ${
                            form.height_unit === u ? 'bg-brand-500 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─── Step 2: Goal ─── */}
          {step === 2 && (
            <div className="flex-1">
              <h2 className="text-xl font-bold text-white mb-1">What's your goal?</h2>
              <p className="text-gray-400 text-sm mb-6">
                Select up to 2 objectives — your plans will be tailored to them
                {form.objectives.length > 0 && (
                  <span className="ml-2 text-brand-400 font-semibold">({form.objectives.length}/2)</span>
                )}
              </p>

              <div className="grid grid-cols-1 gap-2.5">
                {OBJECTIVES.map(({ key, label, emoji, desc }) => {
                  const selected = form.objectives.includes(key);
                  const atMax = form.objectives.length >= 2;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleObjective(key)}
                      disabled={!selected && atMax}
                      className={`flex items-center gap-4 px-4 py-3.5 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-brand-500 bg-brand-500/10'
                          : atMax
                          ? 'border-gray-800 bg-gray-900/30 opacity-40 cursor-not-allowed'
                          : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
                      }`}
                    >
                      <span className="text-2xl">{emoji}</span>
                      <div>
                        <p className={`font-semibold text-sm ${selected ? 'text-brand-400' : 'text-white'}`}>{label}</p>
                        <p className="text-xs text-gray-500">{desc}</p>
                      </div>
                      {selected && (
                        <div className="ml-auto bg-brand-500 rounded-full p-0.5">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ─── Step 3: Training ─── */}
          {step === 3 && (
            <div className="flex-1">
              <h2 className="text-xl font-bold text-white mb-1">Training details</h2>
              <p className="text-gray-400 text-sm mb-6">Helps us calibrate your plan intensity</p>

              <div className="space-y-6">
                <div>
                  <label className="label">Fitness level</label>
                  <div className="space-y-2">
                    {FITNESS_LEVELS.map(({ key, label, desc }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => update('fitness_level', key)}
                        className={`flex items-center gap-4 w-full px-4 py-3 rounded-xl border text-left transition-all ${
                          form.fitness_level === key
                            ? 'border-brand-500 bg-brand-500/10'
                            : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
                        }`}
                      >
                        <div className="flex-1">
                          <p className={`font-semibold text-sm ${form.fitness_level === key ? 'text-brand-400' : 'text-white'}`}>{label}</p>
                          <p className="text-xs text-gray-500">{desc}</p>
                        </div>
                        {form.fitness_level === key && <Check className="h-4 w-4 text-brand-400 shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Current activity level</label>
                  <div className="space-y-2">
                    {ACTIVITY_LEVELS.map(({ key, label, desc }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => update('activity_level', key)}
                        className={`flex items-center gap-4 w-full px-4 py-3 rounded-xl border text-left transition-all ${
                          form.activity_level === key
                            ? 'border-brand-500 bg-brand-500/10'
                            : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
                        }`}
                      >
                        <div className="flex-1">
                          <p className={`font-semibold text-sm ${form.activity_level === key ? 'text-brand-400' : 'text-white'}`}>{label}</p>
                          <p className="text-xs text-gray-500">{desc}</p>
                        </div>
                        {form.activity_level === key && <Check className="h-4 w-4 text-brand-400 shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Days to train per week: <span className="text-brand-400 font-bold">{form.days_per_week}</span></label>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    value={form.days_per_week}
                    onChange={(e) => update('days_per_week', parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                  <div className="flex justify-between text-xs text-gray-600 mt-1">
                    {[1,2,3,4,5,6].map(d => <span key={d}>{d}</span>)}
                  </div>
                </div>

                {/* Session duration */}
                <div>
                  <label className="label">Preferred session length</label>
                  <div className="flex gap-2 flex-wrap">
                    {[30, 45, 60, 75, 90].map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => update('session_duration', d)}
                        className={`flex-1 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                          form.session_duration === d
                            ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                            : 'border-gray-700 bg-gray-800/50 text-gray-400 hover:border-gray-600'
                        }`}
                      >
                        {d} min
                      </button>
                    ))}
                  </div>
                </div>

                {/* Muscle group focus */}
                <div>
                  <label className="label">Focus areas</label>
                  <p className="text-xs text-gray-500 mb-3">Choose which muscle groups to prioritise, or train everything</p>
                  <div className="flex flex-wrap gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => update('muscle_groups', [])}
                      className={`px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                        form.muscle_groups.length === 0
                          ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                          : 'border-gray-700 text-gray-400 hover:border-gray-600 bg-gray-800/50'
                      }`}
                    >
                      ✨ Train Everything
                    </button>
                    {MUSCLE_GROUPS.map(({ key, label, emoji }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleMuscleGroup(key)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                          form.muscle_groups.includes(key)
                            ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                            : 'border-gray-700 text-gray-400 hover:border-gray-600 bg-gray-800/50'
                        }`}
                      >
                        {emoji} {label}
                      </button>
                    ))}
                  </div>

                  {form.muscle_groups.length > 0 && (
                    <div className="pt-1">
                      <label className="label">Groups per session: <span className="text-brand-400 font-bold">{form.muscle_groups_per_day}</span></label>
                      <input
                        type="range"
                        min={1}
                        max={Math.min(4, form.muscle_groups.length)}
                        value={form.muscle_groups_per_day}
                        onChange={(e) => update('muscle_groups_per_day', parseInt(e.target.value))}
                        className="w-full accent-brand-500"
                      />
                      <div className="flex justify-between text-xs text-gray-600 mt-1">
                        {Array.from({ length: Math.min(4, form.muscle_groups.length) }, (_, i) => (
                          <span key={i + 1}>{i + 1}</span>
                        ))}
                      </div>
                      <p className="text-xs text-gray-600 mt-2">
                        Your {form.muscle_groups.length} selected groups will be split into sessions of {form.muscle_groups_per_day} across your {form.days_per_week} training days.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── Step 4: Diet ─── */}
          {step === 4 && (
            <div className="flex-1">
              <h2 className="text-xl font-bold text-white mb-1">Dietary preferences</h2>
              <p className="text-gray-400 text-sm mb-6">Select all that apply (optional)</p>

              <div className="grid grid-cols-2 gap-2.5">
                {DIETARY_RESTRICTIONS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleRestriction(key)}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                      form.dietary_restrictions.includes(key)
                        ? 'border-brand-500 bg-brand-500/10 text-brand-400'
                        : 'border-gray-700 text-gray-400 hover:border-gray-600 bg-gray-800/50'
                    }`}
                  >
                    {label}
                    {form.dietary_restrictions.includes(key) && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>

              <p className="text-xs text-gray-600 mt-4">
                Your meal plan will be generated around these preferences. You can change this later in your profile.
              </p>
            </div>
          )}

          {/* ─── Step 5: Ready ─── */}
          {step === 5 && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <div className="w-20 h-20 bg-brand-500/10 rounded-full flex items-center justify-center mb-6">
                <span className="text-4xl">🚀</span>
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">You're all set!</h2>
              <p className="text-gray-400 text-sm mb-6 max-w-sm">
                We'll generate your personalised workout and diet plans right now. This takes just a few seconds.
              </p>

              <div className="text-left w-full max-w-xs space-y-2 mb-6">
                {[
                  `Goal: ${OBJECTIVES.find(o => o.key === form.objective)?.label}`,
                  `Fitness: ${form.fitness_level}`,
                  `Training: ${form.days_per_week} days/week`,                form.muscle_groups.length > 0
                  ? `Focus: ${form.muscle_groups.join(', ')} (${form.muscle_groups_per_day}/session)`
                  : 'Focus: All muscle groups',                  ...(form.dietary_restrictions.length ? [`Diet: ${form.dietary_restrictions.join(', ')}`] : []),
                ].map((line, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-gray-300">
                    <Check className="h-4 w-4 text-brand-400 shrink-0" />
                    {line}
                  </div>
                ))}
              </div>

              {error && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 mb-4 w-full">
                  <p className="text-red-400 text-sm">{error}</p>
                </div>
              )}

              <button
                onClick={finish}
                disabled={loading}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Generating your plans…</>
                ) : (
                  <>Generate my plans <ChevronRight className="h-4 w-4" /></>
                )}
              </button>
            </div>
          )}

          {/* Navigation buttons */}
          {step < 5 && (
            <div className="flex items-center justify-between mt-8 pt-5 border-t border-gray-800">
              <button
                type="button"
                onClick={() => setStep(s => s - 1)}
                disabled={step === 0}
                className="btn-secondary flex items-center gap-2 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" /> Back
              </button>
              <span className="text-xs text-gray-600">{step + 1} / {STEPS.length}</span>
              <button
                type="button"
                onClick={() => setStep(s => s + 1)}
                disabled={!canAdvance()}
                className="btn-primary flex items-center gap-2"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
