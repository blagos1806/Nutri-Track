import { useEffect, useState } from 'react';
import { plansAPI } from '../services/api';
import { DietPlan, DietDay, Meal } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import MacroRing from '../components/MacroRing';
import { useToast } from '../components/Toast';
import { Apple, RefreshCw, ChevronDown, ChevronUp, ShoppingCart, Pill, Loader2, Flame, Droplets, Trash2, Layers, Pencil, X, Download, FileText, FileSpreadsheet } from 'lucide-react';
import { exportDietPlanPdf, exportDietPlanCsv } from '../services/exportPlan';

interface DietPlanMeta {
  id: number;
  planName: string;
  customName: string | null;
  objective: string;
  dailyCalories: number;
  is_active: boolean;
  created_at: string;
}

function MealCard({ meal }: { meal: Meal }) {
  const [open, setOpen] = useState(false);
  const totalCal = meal.foods.reduce((s, f) => s + f.calories, 0);
  const totalProt = meal.foods.reduce((s, f) => s + f.protein, 0);
  const totalCarb = meal.foods.reduce((s, f) => s + f.carbs, 0);
  const totalFat = meal.foods.reduce((s, f) => s + f.fats, 0);

  return (
    <div className="card">
      <button className="w-full flex items-center gap-4 text-left" onClick={() => setOpen(o => !o)}>
        <div className="w-12 h-12 bg-orange-500/10 rounded-xl flex items-center justify-center shrink-0">
          <span className="text-xl">{
            meal.name === 'Breakfast' ? '🌅' :
            meal.name === 'Morning Snack' ? '🍎' :
            meal.name === 'Lunch' ? '🥗' :
            meal.name === 'Pre-Workout Snack' ? '⚡' :
            meal.name === 'Dinner' ? '🌙' : '🥜'
          }</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-white text-sm">{meal.name}</p>
            <span className="text-xs text-gray-500">{meal.time}</span>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs text-orange-400 font-medium">{totalCal} kcal</span>
            <span className="text-xs text-gray-600">•</span>
            <span className="text-xs text-blue-400">{totalProt}g protein</span>
            <span className="text-xs text-gray-600">•</span>
            <span className="badge bg-gray-800 text-gray-400"><Flame className="h-2.5 w-2.5" /> {meal.prepTime}</span>
          </div>
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-gray-500 shrink-0" /> : <ChevronDown className="h-4 w-4 text-gray-500 shrink-0" />}
      </button>

      {open && (
        <div className="mt-5 space-y-4 animate-fade-in">
          {/* Foods table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left py-2 text-xs text-gray-500 font-medium">Food</th>
                  <th className="text-right py-2 text-xs text-gray-500 font-medium">Portion</th>
                  <th className="text-right py-2 text-xs text-gray-500 font-medium">kcal</th>
                  <th className="text-right py-2 text-xs text-gray-500 font-medium">P</th>
                  <th className="text-right py-2 text-xs text-gray-500 font-medium">C</th>
                  <th className="text-right py-2 text-xs text-gray-500 font-medium">F</th>
                </tr>
              </thead>
              <tbody>
                {meal.foods.map((food, i) => (
                  <tr key={i} className="border-b border-gray-800/50 last:border-0">
                    <td className="py-2.5">
                      <p className="text-white font-medium text-sm">{food.name}</p>
                      {food.benefits && <p className="text-xs text-gray-500">{food.benefits}</p>}
                    </td>
                    <td className="py-2.5 text-right text-gray-400 text-xs whitespace-nowrap">{food.portion}</td>
                    <td className="py-2.5 text-right text-orange-400 font-medium">{food.calories}</td>
                    <td className="py-2.5 text-right text-blue-400">{food.protein}g</td>
                    <td className="py-2.5 text-right text-yellow-400">{food.carbs}g</td>
                    <td className="py-2.5 text-right text-pink-400">{food.fats}g</td>
                  </tr>
                ))}
                <tr className="bg-gray-800/30">
                  <td className="py-2 font-semibold text-sm text-white" colSpan={2}>Meal Total</td>
                  <td className="py-2 text-right font-bold text-orange-400">{totalCal}</td>
                  <td className="py-2 text-right font-bold text-blue-400">{totalProt}g</td>
                  <td className="py-2 text-right font-bold text-yellow-400">{totalCarb}g</td>
                  <td className="py-2 text-right font-bold text-pink-400">{totalFat}g</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Alternatives */}
          {meal.alternatives?.length > 0 && (
            <div>
              <p className="text-xs text-gray-500 font-medium mb-2">Alternatives:</p>
              <div className="flex flex-wrap gap-2">
                {meal.alternatives.map((alt, i) => (
                  <span key={i} className="badge bg-gray-800 text-gray-400 border border-gray-700">{alt}</span>
                ))}
              </div>
            </div>
          )}

          {/* Meal prep tip */}
          {meal.mealPrepTip && (
            <div className="bg-brand-500/5 border border-brand-500/20 rounded-xl p-3">
              <p className="text-xs text-brand-400 font-medium mb-1">💡 Meal prep tip</p>
              <p className="text-sm text-gray-300">{meal.mealPrepTip}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DietPlanPage() {
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [customName, setCustomName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<'meals' | 'shopping' | 'tips'>('meals');
  const [allPlans, setAllPlans] = useState<DietPlanMeta[]>([]);
  const [planLimit, setPlanLimit] = useState(3);
  const [showManage, setShowManage] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [selectedDay, setSelectedDay] = useState(0);
  const { success, error: toastError } = useToast();

  async function loadAllPlans() {
    try {
      const res = await plansAPI.listDiets();
      setAllPlans(res.data.plans ?? []);
      setPlanLimit(res.data.limit ?? 3);
    } catch { /**/ }
  }

  useEffect(() => {
    Promise.all([
      plansAPI.getDiet().then(res => { setPlan(res.data.plan); setCreatedAt(res.data.created_at); setCustomName(res.data.customName || null); }).catch(() => {}),
      loadAllPlans(),
    ]).finally(() => setLoading(false));
  }, []);

  async function regenerate() {
    setGenerating(true);
    try {
      const res = await plansAPI.generateDiet();
      setPlan(res.data.plan);
      setCreatedAt(new Date().toISOString());
      setCustomName(null);
      await loadAllPlans();
      success('New diet plan generated!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to generate plan';
      toastError(msg);
    } finally {
      setGenerating(false);
    }
  }

  async function activatePlan(id: number) {
    try {
      const res = await plansAPI.activateDiet(id);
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
      const res = await plansAPI.deleteDiet(id);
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
      await plansAPI.renameDiet(id, name);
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
      <div className="text-4xl mb-4">🥗</div>
      <h2 className="text-xl font-bold text-white mb-2">No diet plan yet</h2>
      <p className="text-gray-400 text-sm mb-6">Generate your personalised nutrition plan now</p>
      <button onClick={regenerate} disabled={generating} className="btn-primary flex items-center gap-2">
        {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Apple className="h-4 w-4" />}
        Generate Diet Plan
      </button>
    </div>
  );

  const totalMacrosCal = plan.macros
    ? plan.macros.protein * 4 + plan.macros.carbs * 4 + plan.macros.fats * 9
    : plan.dailyCalories;

  const pPct = plan.macros ? Math.round((plan.macros.protein * 4 / totalMacrosCal) * 100) : 0;
  const cPct = plan.macros ? Math.round((plan.macros.carbs * 4 / totalMacrosCal) * 100) : 0;
  const fPct = plan.macros ? Math.round((plan.macros.fats * 9 / totalMacrosCal) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex-1">
          <p className="text-xs text-orange-400 font-semibold uppercase tracking-wider mb-1">Diet Plan</p>
          <h1 className="text-2xl font-bold text-white">{customName || plan.planName}</h1>
          {createdAt && (
            <p className="text-xs text-gray-600 mt-1">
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
              <button onClick={() => exportDietPlanPdf(plan)} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700/60 rounded-t-xl">
                <FileText className="h-4 w-4 text-red-400" /> PDF
              </button>
              <button onClick={() => exportDietPlanCsv(plan)} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700/60 rounded-b-xl">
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

      {/* Macros overview */}
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="text-center">
            <p className="text-3xl font-bold text-white">{plan.dailyCalories}</p>
            <p className="text-sm text-gray-400">daily calories</p>
            <div className="flex items-center justify-center gap-1.5 mt-1">
              <Droplets className="h-3.5 w-3.5 text-blue-400" />
              <span className="text-xs text-gray-500">{plan.hydration}</span>
            </div>
          </div>

          <div className="flex items-center gap-6 flex-wrap justify-center sm:justify-start">
            <MacroRing value={pPct} size={80} color="#3b82f6" label={`${plan.macros?.protein}g`} sublabel="Protein" />
            <MacroRing value={cPct} size={80} color="#f59e0b" label={`${plan.macros?.carbs}g`} sublabel="Carbs" />
            <MacroRing value={fPct} size={80} color="#ec4899" label={`${plan.macros?.fats}g`} sublabel="Fats" />
            {plan.macros?.fiber && (
              <MacroRing value={Math.min(100, Math.round((plan.macros.fiber / 35) * 100))} size={80} color="#10b981" label={`${plan.macros.fiber}g`} sublabel="Fiber" />
            )}
          </div>

          <div className="flex-1 grid grid-cols-3 gap-3 hidden sm:grid">
            {[
              { label: 'Protein', g: plan.macros?.protein, pct: pPct, color: 'bg-blue-500' },
              { label: 'Carbs',   g: plan.macros?.carbs,   pct: cPct, color: 'bg-yellow-500' },
              { label: 'Fats',    g: plan.macros?.fats,    pct: fPct, color: 'bg-pink-500' },
            ].map(({ label, g, pct, color }) => (
              <div key={label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-400">{label}</span>
                  <span className="text-white font-medium">{pct}%</span>
                </div>
                <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                  <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-gray-500 mt-0.5">{g}g</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* My Plans manager */}
      {allPlans.length >= 1 && (
        <div className="card">
          <button
            className="w-full flex items-center justify-between"
            onClick={() => setShowManage(m => !m)}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="h-4 w-4 text-orange-400" />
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
                    p.is_active ? 'bg-orange-500/10 border border-orange-500/30' : 'bg-gray-800/50'
                  }`}
                >
                  {renamingId === p.id ? (
                    <>
                      <input
                        className="flex-1 bg-gray-900 border border-orange-500 rounded-lg px-2 py-1 text-sm text-white focus:outline-none min-w-0"
                        value={renameValue}
                        autoFocus
                        onChange={e => setRenameValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') renamePlan(p.id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                      />
                      <button onClick={() => renamePlan(p.id)} className="text-xs text-orange-400 hover:text-orange-300 font-medium px-2 py-1 bg-orange-500/10 rounded-lg shrink-0">Save</button>
                      <button onClick={() => setRenamingId(null)} className="text-gray-500 hover:text-gray-300 shrink-0"><X className="h-3.5 w-3.5" /></button>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{p.customName || p.planName}</p>
                        <p className="text-xs text-gray-500">
                          {p.dailyCalories} kcal/day · {new Date(p.created_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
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
                        <span className="badge bg-orange-500/20 text-orange-400 shrink-0">Active</span>
                      ) : (
                        <button
                          onClick={() => activatePlan(p.id)}
                          className="text-xs text-orange-400 hover:text-orange-300 shrink-0 font-medium"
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

      {/* Tabs */}
      <div className="flex border-b border-gray-800 gap-1">
        {(['meals', 'shopping', 'tips'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-3 text-sm font-medium capitalize transition-all border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-brand-500 text-brand-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab === 'meals' ? '🍽️ Meal Plan' : tab === 'shopping' ? '🛒 Shopping List' : '💡 Tips'}
          </button>
        ))}
      </div>

      {/* Meals tab */}
      {activeTab === 'meals' && (
        <div className="space-y-4">
          {/* Day selector */}
          {plan.weeklyMeals && plan.weeklyMeals.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
              {plan.weeklyMeals.map((day, i) => {
                const isTraining = day.meals.some(m => m.name === 'Pre-Workout Snack');
                return (
                  <button
                    key={i}
                    onClick={() => setSelectedDay(i)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      selectedDay === i
                        ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                        : 'bg-gray-800/60 text-gray-400 hover:bg-gray-700/60 hover:text-gray-200'
                    }`}
                  >
                    {day.dayName} {isTraining ? '💪' : '😴'}
                  </button>
                );
              })}
            </div>
          )}

          {/* Meals for selected day */}
          {(() => {
            const currentDay = plan.weeklyMeals?.[selectedDay];
            const meals = currentDay?.meals ?? [];
            return meals.map((meal, i) => (
              <MealCard key={`${selectedDay}-${i}`} meal={meal} />
            ));
          })()}
        </div>
      )}

      {/* Shopping tab */}
      {activeTab === 'shopping' && plan.shoppingList && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(Object.entries(plan.shoppingList) as [string, string[]][]).map(([category, items]) => (
              <div key={category} className="card">
                <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-brand-400" />
                  {category.charAt(0).toUpperCase() + category.slice(1).replace(/_/g, ' ')}
                </h3>
                <div className="space-y-1.5">
                  {items.map((item, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-gray-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {plan.mealPrepGuide && (
            <div className="card bg-orange-500/5 border-orange-500/20">
              <h3 className="text-sm font-semibold text-orange-400 mb-2">📦 Meal Prep Guide</h3>
              <p className="text-sm text-gray-300 leading-relaxed">{plan.mealPrepGuide}</p>
            </div>
          )}
        </div>
      )}

      {/* Tips tab */}
      {activeTab === 'tips' && (
        <div className="space-y-5">
          {plan.supplements?.length > 0 && (
            <div className="card">
              <h3 className="text-sm font-semibold text-violet-400 mb-4 flex items-center gap-2">
                <Pill className="h-4 w-4" /> Supplement Recommendations
              </h3>
              <div className="space-y-3">
                {plan.supplements.map((s, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-gray-800/50 rounded-xl">
                    <div className="w-8 h-8 bg-violet-500/10 rounded-lg flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-violet-400">{i + 1}</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white flex items-center gap-2">
                        {s.name}
                        {s.optional && <span className="badge bg-gray-700 text-gray-400">Optional</span>}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{s.purpose}</p>
                      <p className="text-xs text-gray-600 mt-0.5">⏰ {s.timing}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {plan.foodsToAvoid?.length > 0 && (
            <div className="card bg-red-500/5 border-red-500/20">
              <h3 className="text-sm font-semibold text-red-400 mb-3">🚫 Foods to Avoid</h3>
              <div className="space-y-1.5">
                {plan.foodsToAvoid.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-gray-300">
                    <span className="text-red-500">✗</span> {f}
                  </div>
                ))}
              </div>
            </div>
          )}

          {plan.tips?.length > 0 && (
            <div className="card">
              <h3 className="text-sm font-semibold text-brand-400 mb-4">💚 Nutrition Tips</h3>
              <div className="space-y-3">
                {plan.tips.map((tip, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 bg-brand-500/10 text-brand-400 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <p className="text-sm text-gray-300 leading-relaxed">{tip}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
