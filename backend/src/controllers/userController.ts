import { Response } from 'express';
import { getDb } from '../database/db';
import { AuthRequest } from '../middleware/auth';

export function getProfile(req: AuthRequest, res: Response): void {
  try {
    const db = getDb();
    const profile = db
      .prepare(
        `SELECT u.id, u.email, u.name, u.created_at,
                p.age, p.weight, p.weight_unit, p.height, p.height_unit,
                p.gender, p.objective, p.activity_level, p.days_per_week,
                p.dietary_restrictions, p.fitness_level, p.muscle_groups,
                p.muscle_groups_per_day, p.session_duration, p.onboarding_completed
         FROM users u
         LEFT JOIN user_profiles p ON u.id = p.user_id
         WHERE u.id = ?`
      )
      .get(req.userId) as Record<string, unknown> | undefined;

    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    if (typeof profile.dietary_restrictions === 'string') {
      try { profile.dietary_restrictions = JSON.parse(profile.dietary_restrictions); } catch { profile.dietary_restrictions = []; }
    }
    if (typeof profile.muscle_groups === 'string') {
      try { profile.muscle_groups = JSON.parse(profile.muscle_groups); } catch { profile.muscle_groups = []; }
    }
    // Normalize objective column → objectives array
    if (typeof profile.objective === 'string') {
      try {
        const parsed = JSON.parse(profile.objective);
        profile.objectives = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
      } catch { profile.objectives = profile.objective ? [profile.objective] : []; }
    } else {
      profile.objectives = [];
    }
    delete profile.objective;
    if (profile.session_duration == null) profile.session_duration = 45;

    res.json({ profile });
  } catch (err) {
    console.error('GetProfile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export function updateProfile(req: AuthRequest, res: Response): void {
  try {
    const {
      name, age, weight, weight_unit, height, height_unit,
      gender, objectives, activity_level, days_per_week,
      dietary_restrictions, fitness_level, muscle_groups, muscle_groups_per_day,
      session_duration, onboarding_completed,
    } = req.body;

    const db = getDb();
    if (name && typeof name === 'string' && name.trim()) {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name.trim(), req.userId);
    }
    db.prepare(
      `UPDATE user_profiles
       SET age = ?, weight = ?, weight_unit = ?, height = ?, height_unit = ?,
           gender = ?, objective = ?, activity_level = ?, days_per_week = ?,
           dietary_restrictions = ?, fitness_level = ?, muscle_groups = ?,
           muscle_groups_per_day = ?, session_duration = ?, onboarding_completed = ?,
           updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      age ?? null, weight ?? null, weight_unit || 'kg', height ?? null, height_unit || 'cm',
      gender ?? null, JSON.stringify(Array.isArray(objectives) ? objectives : []),
      activity_level || 'moderate', days_per_week ?? 3,
      JSON.stringify(dietary_restrictions || []),
      fitness_level || 'beginner',
      JSON.stringify(muscle_groups || []),
      muscle_groups_per_day ?? 2,
      session_duration ?? 45,
      onboarding_completed ? 1 : 0,
      req.userId
    );

    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    console.error('UpdateProfile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
