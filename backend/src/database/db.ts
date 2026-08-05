import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), 'nutritrack.db');

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

export function initDatabase(): void {
  const database = getDb();

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      age INTEGER,
      weight REAL,
      weight_unit TEXT DEFAULT 'kg',
      height REAL,
      height_unit TEXT DEFAULT 'cm',
      gender TEXT,
      objective TEXT,
      activity_level TEXT DEFAULT 'moderate',
      days_per_week INTEGER DEFAULT 3,
      dietary_restrictions TEXT DEFAULT '[]',
      fitness_level TEXT DEFAULT 'beginner',
      muscle_groups TEXT DEFAULT '[]',
      muscle_groups_per_day INTEGER DEFAULT 2,
      session_duration INTEGER DEFAULT 45,
      onboarding_completed INTEGER DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workout_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan_data TEXT NOT NULL,
      custom_name TEXT DEFAULT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS diet_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan_data TEXT NOT NULL,
      custom_name TEXT DEFAULT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS calisthenics_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan_data TEXT NOT NULL,
      custom_name TEXT DEFAULT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS progress_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      weight REAL,
      workout_completed INTEGER DEFAULT 0,
      water_intake REAL,
      mood TEXT,
      energy_level INTEGER,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, date)
    );
  `);

  console.log('✅ Database initialized');

  // Migrate existing databases (safe: ignore if column already exists)
  try { database.exec(`ALTER TABLE user_profiles ADD COLUMN muscle_groups TEXT DEFAULT '[]'`); } catch { /* already exists */ }
  try { database.exec(`ALTER TABLE user_profiles ADD COLUMN muscle_groups_per_day INTEGER DEFAULT 2`); } catch { /* already exists */ }
  try { database.exec(`ALTER TABLE user_profiles ADD COLUMN session_duration INTEGER DEFAULT 45`); } catch { /* already exists */ }
  try { database.exec(`ALTER TABLE workout_plans ADD COLUMN custom_name TEXT DEFAULT NULL`); } catch { /* already exists */ }
  try { database.exec(`ALTER TABLE diet_plans ADD COLUMN custom_name TEXT DEFAULT NULL`); } catch { /* already exists */ }
  try { database.exec(`ALTER TABLE calisthenics_plans ADD COLUMN custom_name TEXT DEFAULT NULL`); } catch { /* already exists */ }
}
