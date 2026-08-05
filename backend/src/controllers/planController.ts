import { Response } from 'express';
import { getDb } from '../database/db';
import { AuthRequest } from '../middleware/auth';
import { generateWorkoutPlan, generateDietPlan, generateCalisthenicsPlan, UserProfile } from '../services/aiService';

interface ProfileRow {
  age: number;
  weight: number;
  weight_unit: string;
  height: number;
  height_unit: string;
  gender: string;
  objective: string;
  activity_level: string;
  days_per_week: number;
  dietary_restrictions: string;
  fitness_level: string;
  muscle_groups: string;
  muscle_groups_per_day: number;
  session_duration: number;
  name: string;
}

const VALID_MUSCLE_GROUPS = new Set([
  'chest', 'back', 'shoulders', 'triceps', 'biceps', 'legs', 'glutes', 'core', 'abs', 'cardio',
]);

const WEEKDAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function normalizeWorkoutDays(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const values = input
    .map((d) => String(d || '').trim().toLowerCase())
    .filter(Boolean);
  const map: Record<string, string> = {
    mon: 'Monday', monday: 'Monday',
    tue: 'Tuesday', tues: 'Tuesday', tuesday: 'Tuesday',
    wed: 'Wednesday', wednesday: 'Wednesday',
    thu: 'Thursday', thur: 'Thursday', thurs: 'Thursday', thursday: 'Thursday',
    fri: 'Friday', friday: 'Friday',
    sat: 'Saturday', saturday: 'Saturday',
    sun: 'Sunday', sunday: 'Sunday',
  };
  const unique = Array.from(new Set(values.map((v) => map[v]).filter(Boolean)));
  return WEEKDAY_ORDER.filter((d) => unique.includes(d));
}

function normalizeMuscleGroups(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const normalized = input
    .map((g) => String(g || '').trim().toLowerCase())
    .filter((g) => VALID_MUSCLE_GROUPS.has(g));
  return Array.from(new Set(normalized));
}

function getProfileOrFail(userId: number, res: Response): UserProfile | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.name, p.age, p.weight, p.weight_unit, p.height, p.height_unit,
              p.gender, p.objective, p.activity_level, p.days_per_week,
              p.dietary_restrictions, p.fitness_level,
              p.muscle_groups, p.muscle_groups_per_day, p.session_duration
       FROM users u JOIN user_profiles p ON u.id = p.user_id
       WHERE u.id = ?`
    )
    .get(userId) as ProfileRow | undefined;

  if (!row || !row.age || !row.weight || !row.height) {
    res.status(400).json({ error: 'Please complete your profile before generating a plan.' });
    return null;
  }

  let objectives: string[];
  try {
    const parsed = JSON.parse(row.objective || '[]');
    objectives = Array.isArray(parsed) ? parsed : (parsed ? [String(parsed)] : []);
  } catch { objectives = row.objective ? [row.objective] : []; }

  return {
    name: row.name,
    age: row.age,
    weight: row.weight,
    weight_unit: row.weight_unit,
    height: row.height,
    height_unit: row.height_unit,
    gender: row.gender,
    objectives,
    session_duration_min: row.session_duration || 45,
    activity_level: row.activity_level,
    days_per_week: row.days_per_week,
    dietary_restrictions: JSON.parse(row.dietary_restrictions || '[]'),
    fitness_level: row.fitness_level,
    muscle_groups: JSON.parse(row.muscle_groups || '[]'),
    muscle_groups_per_day: row.muscle_groups_per_day || 2,
  };
}

export async function generateWorkoutPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const profile = getProfileOrFail(req.userId!, res);
    if (!profile) return;

    const requestedGroups = normalizeMuscleGroups(req.body?.muscle_groups);
    const requestedDays = normalizeWorkoutDays(req.body?.workout_days);
    const requestedDurationRaw = Number(req.body?.session_duration);
    const requestedDuration = Number.isFinite(requestedDurationRaw)
      ? Math.max(20, Math.min(180, Math.round(requestedDurationRaw)))
      : null;
    const requestedNotes = typeof req.body?.workout_notes === 'string'
      ? req.body.workout_notes.trim().slice(0, 800)
      : '';

    if (requestedGroups.length > 0) {
      profile.muscle_groups = requestedGroups;
      profile.muscle_groups_per_day = Math.min(profile.muscle_groups_per_day || 2, requestedGroups.length);
    }

    if (requestedDays.length > 0) {
      profile.preferred_workout_days = requestedDays;
      profile.days_per_week = requestedDays.length;
    }

    if (requestedDuration) {
      profile.session_duration_min = requestedDuration;
    }

    if (requestedNotes) {
      profile.workout_notes = requestedNotes;
    }

    const db = getDb();
    const { cnt } = db.prepare('SELECT COUNT(*) as cnt FROM workout_plans WHERE user_id = ?').get(req.userId) as { cnt: number };
    if (cnt >= MAX_PLANS) {
      res.status(409).json({ error: `Plan limit reached (${MAX_PLANS}/${MAX_PLANS}). Delete an existing plan before generating a new one.` });
      return;
    }

    db.prepare('UPDATE workout_plans SET is_active = 0 WHERE user_id = ?').run(req.userId);

    const plan = await generateWorkoutPlan(profile);
    const result = db
      .prepare('INSERT INTO workout_plans (user_id, plan_data, is_active) VALUES (?, ?, 1)')
      .run(req.userId, JSON.stringify(plan));

    res.json({ plan, id: result.lastInsertRowid });
  } catch (err) {
    console.error('GenerateWorkout error:', err);
    res.status(500).json({ error: 'Failed to generate workout plan' });
  }
}

export async function getWorkoutPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db
      .prepare('SELECT id, plan_data, created_at, custom_name FROM workout_plans WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC LIMIT 1')
      .get(req.userId) as { id: number; plan_data: string; created_at: string; custom_name: string | null } | undefined;

    if (!row) {
      res.json({ plan: null });
      return;
    }

    res.json({ plan: JSON.parse(row.plan_data), id: row.id, created_at: row.created_at, customName: row.custom_name || null });
  } catch (err) {
    console.error('GetWorkout error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function generateDietPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const profile = getProfileOrFail(req.userId!, res);
    if (!profile) return;

    const db = getDb();
    const { cnt } = db.prepare('SELECT COUNT(*) as cnt FROM diet_plans WHERE user_id = ?').get(req.userId) as { cnt: number };
    if (cnt >= MAX_PLANS) {
      res.status(409).json({ error: `Plan limit reached (${MAX_PLANS}/${MAX_PLANS}). Delete an existing plan before generating a new one.` });
      return;
    }

    db.prepare('UPDATE diet_plans SET is_active = 0 WHERE user_id = ?').run(req.userId);

    const plan = await generateDietPlan(profile);
    const result = db
      .prepare('INSERT INTO diet_plans (user_id, plan_data, is_active) VALUES (?, ?, 1)')
      .run(req.userId, JSON.stringify(plan));

    res.json({ plan, id: result.lastInsertRowid });
  } catch (err) {
    console.error('GenerateDiet error:', err);
    res.status(500).json({ error: 'Failed to generate diet plan' });
  }
}

export async function getDietPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db
      .prepare('SELECT id, plan_data, created_at, custom_name FROM diet_plans WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC LIMIT 1')
      .get(req.userId) as { id: number; plan_data: string; created_at: string; custom_name: string | null } | undefined;

    if (!row) {
      res.json({ plan: null });
      return;
    }

    res.json({ plan: JSON.parse(row.plan_data), id: row.id, created_at: row.created_at, customName: row.custom_name || null });
  } catch (err) {
    console.error('GetDiet error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// ─── Plan management: list / delete / activate ────────────────────────────────

type PlanRow = { id: number; plan_data: string; is_active: number; created_at: string; custom_name: string | null };

const MAX_PLANS = 3;

export async function listWorkoutPlansHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const rows = db
      .prepare('SELECT id, plan_data, is_active, created_at, custom_name FROM workout_plans WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.userId) as PlanRow[];
    const plans = rows.map(r => {
      const d = JSON.parse(r.plan_data) as { planName: string; objective: string; daysPerWeek: number };
      return { id: r.id, planName: d.planName, customName: r.custom_name || null, objective: d.objective, daysPerWeek: d.daysPerWeek, is_active: r.is_active === 1, created_at: r.created_at };
    });
    res.json({ plans, total: plans.length, limit: MAX_PLANS });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function deleteWorkoutPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db.prepare('SELECT id, is_active FROM workout_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId) as { id: number; is_active: number } | undefined;
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    const wasActive = row.is_active === 1;
    db.prepare('DELETE FROM workout_plans WHERE id = ?').run(req.params.id);
    if (wasActive) {
      const next = db.prepare('SELECT id, plan_data, created_at, custom_name FROM workout_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(req.userId) as { id: number; plan_data: string; created_at: string; custom_name: string | null } | undefined;
      if (next) {
        db.prepare('UPDATE workout_plans SET is_active = 1 WHERE id = ?').run(next.id);
        res.json({ message: 'Plan deleted', planChanged: true, newActivePlan: { plan: JSON.parse(next.plan_data), id: next.id, created_at: next.created_at, customName: next.custom_name || null } });
      } else {
        res.json({ message: 'Plan deleted', planChanged: true, newActivePlan: null });
      }
    } else {
      res.json({ message: 'Plan deleted', planChanged: false });
    }
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function activateWorkoutPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db.prepare('SELECT id FROM workout_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    db.prepare('UPDATE workout_plans SET is_active = 0 WHERE user_id = ?').run(req.userId);
    db.prepare('UPDATE workout_plans SET is_active = 1 WHERE id = ?').run(req.params.id);
    const updated = db.prepare('SELECT id, plan_data, created_at, custom_name FROM workout_plans WHERE id = ?').get(req.params.id) as { id: number; plan_data: string; created_at: string; custom_name: string | null };
    res.json({ plan: JSON.parse(updated.plan_data), id: updated.id, created_at: updated.created_at, customName: updated.custom_name || null });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function listDietPlansHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const rows = db
      .prepare('SELECT id, plan_data, is_active, created_at, custom_name FROM diet_plans WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.userId) as PlanRow[];
    const plans = rows.map(r => {
      const d = JSON.parse(r.plan_data) as { planName: string; objective: string; dailyCalories: number };
      return { id: r.id, planName: d.planName, customName: r.custom_name || null, objective: d.objective, dailyCalories: d.dailyCalories, is_active: r.is_active === 1, created_at: r.created_at };
    });
    res.json({ plans, total: plans.length, limit: MAX_PLANS });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function deleteDietPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db.prepare('SELECT id, is_active FROM diet_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId) as { id: number; is_active: number } | undefined;
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    const wasActive = row.is_active === 1;
    db.prepare('DELETE FROM diet_plans WHERE id = ?').run(req.params.id);
    if (wasActive) {
      const next = db.prepare('SELECT id, plan_data, created_at, custom_name FROM diet_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(req.userId) as { id: number; plan_data: string; created_at: string; custom_name: string | null } | undefined;
      if (next) {
        db.prepare('UPDATE diet_plans SET is_active = 1 WHERE id = ?').run(next.id);
        res.json({ message: 'Plan deleted', planChanged: true, newActivePlan: { plan: JSON.parse(next.plan_data), id: next.id, created_at: next.created_at, customName: next.custom_name || null } });
      } else {
        res.json({ message: 'Plan deleted', planChanged: true, newActivePlan: null });
      }
    } else {
      res.json({ message: 'Plan deleted', planChanged: false });
    }
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function activateDietPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db.prepare('SELECT id FROM diet_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    db.prepare('UPDATE diet_plans SET is_active = 0 WHERE user_id = ?').run(req.userId);
    db.prepare('UPDATE diet_plans SET is_active = 1 WHERE id = ?').run(req.params.id);
    const updated = db.prepare('SELECT id, plan_data, created_at, custom_name FROM diet_plans WHERE id = ?').get(req.params.id) as { id: number; plan_data: string; created_at: string; custom_name: string | null };
    res.json({ plan: JSON.parse(updated.plan_data), id: updated.id, created_at: updated.created_at, customName: updated.custom_name || null });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function renameWorkoutPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Name is required' }); return;
    }
    const db = getDb();
    const row = db.prepare('SELECT id FROM workout_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    db.prepare('UPDATE workout_plans SET custom_name = ? WHERE id = ?').run(name.trim(), req.params.id);
    res.json({ message: 'Plan renamed', customName: name.trim() });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function renameDietPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Name is required' }); return;
    }
    const db = getDb();
    const row = db.prepare('SELECT id FROM diet_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    db.prepare('UPDATE diet_plans SET custom_name = ? WHERE id = ?').run(name.trim(), req.params.id);
    res.json({ message: 'Plan renamed', customName: name.trim() });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

// ─── Calisthenics plan handlers ───────────────────────────────────────────────

export async function generateCalisthenicsPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const profile = getProfileOrFail(req.userId!, res);
    if (!profile) return;
    const db = getDb();
    const { cnt } = db.prepare('SELECT COUNT(*) as cnt FROM calisthenics_plans WHERE user_id = ?').get(req.userId) as { cnt: number };
    if (cnt >= MAX_PLANS) {
      res.status(409).json({ error: `Plan limit reached (${MAX_PLANS}/${MAX_PLANS}). Delete an existing plan before generating a new one.` });
      return;
    }
    db.prepare('UPDATE calisthenics_plans SET is_active = 0 WHERE user_id = ?').run(req.userId);
    const plan = await generateCalisthenicsPlan(profile);
    const result = db.prepare('INSERT INTO calisthenics_plans (user_id, plan_data, is_active) VALUES (?, ?, 1)').run(req.userId, JSON.stringify(plan));
    res.json({ plan, id: result.lastInsertRowid });
  } catch (err) {
    console.error('GenerateCalisthenics error:', err);
    res.status(500).json({ error: 'Failed to generate calisthenics plan' });
  }
}

export async function getCalisthenicsPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db.prepare('SELECT id, plan_data, created_at, custom_name FROM calisthenics_plans WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC LIMIT 1').get(req.userId) as { id: number; plan_data: string; created_at: string; custom_name: string | null } | undefined;
    if (!row) { res.json({ plan: null }); return; }
    res.json({ plan: JSON.parse(row.plan_data), id: row.id, created_at: row.created_at, customName: row.custom_name || null });
  } catch (err) {
    console.error('GetCalisthenics error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function listCalisthenicsPlansHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT id, plan_data, is_active, created_at, custom_name FROM calisthenics_plans WHERE user_id = ? ORDER BY created_at DESC').all(req.userId) as PlanRow[];
    const plans = rows.map(r => {
      const d = JSON.parse(r.plan_data) as { planName: string; objective: string; level: string; daysPerWeek: number };
      return { id: r.id, planName: d.planName, customName: r.custom_name || null, objective: d.objective, level: d.level, daysPerWeek: d.daysPerWeek, is_active: r.is_active === 1, created_at: r.created_at };
    });
    res.json({ plans, total: plans.length, limit: MAX_PLANS });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function deleteCalisthenicsPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db.prepare('SELECT id, is_active FROM calisthenics_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId) as { id: number; is_active: number } | undefined;
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    const wasActive = row.is_active === 1;
    db.prepare('DELETE FROM calisthenics_plans WHERE id = ?').run(req.params.id);
    if (wasActive) {
      const next = db.prepare('SELECT id, plan_data, created_at, custom_name FROM calisthenics_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(req.userId) as { id: number; plan_data: string; created_at: string; custom_name: string | null } | undefined;
      if (next) {
        db.prepare('UPDATE calisthenics_plans SET is_active = 1 WHERE id = ?').run(next.id);
        res.json({ message: 'Plan deleted', planChanged: true, newActivePlan: { plan: JSON.parse(next.plan_data), id: next.id, created_at: next.created_at, customName: next.custom_name || null } });
      } else {
        res.json({ message: 'Plan deleted', planChanged: true, newActivePlan: null });
      }
    } else {
      res.json({ message: 'Plan deleted', planChanged: false });
    }
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function activateCalisthenicsPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const db = getDb();
    const row = db.prepare('SELECT id FROM calisthenics_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    db.prepare('UPDATE calisthenics_plans SET is_active = 0 WHERE user_id = ?').run(req.userId);
    db.prepare('UPDATE calisthenics_plans SET is_active = 1 WHERE id = ?').run(req.params.id);
    const updated = db.prepare('SELECT id, plan_data, created_at, custom_name FROM calisthenics_plans WHERE id = ?').get(req.params.id) as { id: number; plan_data: string; created_at: string; custom_name: string | null };
    res.json({ plan: JSON.parse(updated.plan_data), id: updated.id, created_at: updated.created_at, customName: updated.custom_name || null });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}

export async function renameCalisthenicsPlanHandler(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Name is required' }); return;
    }
    const db = getDb();
    const row = db.prepare('SELECT id FROM calisthenics_plans WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
    if (!row) { res.status(404).json({ error: 'Plan not found' }); return; }
    db.prepare('UPDATE calisthenics_plans SET custom_name = ? WHERE id = ?').run(name.trim(), req.params.id);
    res.json({ message: 'Plan renamed', customName: name.trim() });
  } catch { res.status(500).json({ error: 'Internal server error' }); }
}
