import { Response } from 'express';
import { getDb } from '../database/db';
import { AuthRequest } from '../middleware/auth';

interface ProgressRow {
  id: number;
  user_id: number;
  date: string;
  weight: number | null;
  workout_completed: number;
  water_intake: number | null;
  mood: string | null;
  energy_level: number | null;
  notes: string | null;
  created_at: string;
}

export function getProgress(req: AuthRequest, res: Response): void {
  try {
    const db = getDb();
    const { limit = '30', offset = '0' } = req.query as Record<string, string>;
    const entries = db
      .prepare(
        `SELECT * FROM progress_entries WHERE user_id = ?
         ORDER BY date DESC LIMIT ? OFFSET ?`
      )
      .all(req.userId, parseInt(limit), parseInt(offset)) as ProgressRow[];
    res.json({ entries });
  } catch (err) {
    console.error('GetProgress error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export function logProgress(req: AuthRequest, res: Response): void {
  try {
    const { date, weight, workout_completed, water_intake, mood, energy_level, notes } = req.body;
    if (!date) { res.status(400).json({ error: 'Date is required' }); return; }

    const db = getDb();
    db.prepare(
      `INSERT INTO progress_entries (user_id, date, weight, workout_completed, water_intake, mood, energy_level, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, date) DO UPDATE SET
         weight = excluded.weight,
         workout_completed = excluded.workout_completed,
         water_intake = excluded.water_intake,
         mood = excluded.mood,
         energy_level = excluded.energy_level,
         notes = excluded.notes`
    ).run(
      req.userId, date, weight ?? null, workout_completed ? 1 : 0,
      water_intake ?? null, mood ?? null, energy_level ?? null, notes ?? null
    );

    res.json({ message: 'Progress logged successfully' });
  } catch (err) {
    console.error('LogProgress error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export function updateProgress(req: AuthRequest, res: Response): void {
  try {
    const { date } = req.params;
    const { weight, workout_completed, water_intake, mood, energy_level, notes } = req.body;

    const db = getDb();
    db.prepare(
      `UPDATE progress_entries
       SET weight = ?, workout_completed = ?, water_intake = ?, mood = ?, energy_level = ?, notes = ?
       WHERE user_id = ? AND date = ?`
    ).run(
      weight ?? null, workout_completed ? 1 : 0,
      water_intake ?? null, mood ?? null, energy_level ?? null, notes ?? null,
      req.userId, date
    );

    res.json({ message: 'Progress updated successfully' });
  } catch (err) {
    console.error('UpdateProgress error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export function getProgressStats(req: AuthRequest, res: Response): void {
  try {
    const db = getDb();

    const last30 = db
      .prepare(`SELECT * FROM progress_entries WHERE user_id = ? ORDER BY date DESC LIMIT 30`)
      .all(req.userId) as ProgressRow[];

    const workoutsCompleted = last30.filter((e) => e.workout_completed).length;

    // Calculate streak
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    const sortedDates = last30.map((e) => e.date).sort((a, b) => (a > b ? -1 : 1));

    for (let i = 0; i < sortedDates.length; i++) {
      const expected = new Date();
      expected.setDate(expected.getDate() - i);
      const expectedStr = expected.toISOString().split('T')[0];
      if (sortedDates[i] === expectedStr) {
        streak++;
      } else break;
    }

    const weightEntries = last30.filter((e) => e.weight !== null);
    const latestWeight = weightEntries.length > 0 ? weightEntries[0].weight : null;
    const oldestWeight = weightEntries.length > 1 ? weightEntries[weightEntries.length - 1].weight : null;
    const weightChange = latestWeight && oldestWeight ? +(latestWeight - oldestWeight).toFixed(1) : null;

    res.json({
      stats: {
        streak,
        workoutsCompleted,
        totalEntries: last30.length,
        latestWeight,
        weightChange,
        today,
        hasLoggedToday: sortedDates[0] === today,
      },
      weightHistory: weightEntries.reverse().map((e) => ({ date: e.date, weight: e.weight })),
    });
  } catch (err) {
    console.error('GetProgressStats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
