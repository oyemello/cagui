// lib/component-generator/db.js
// SQLite client for persisting generated components across server restarts.
// The DB file lives at ./data/generated-components.db (relative to project root).

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'generated-components.db');

let _db = null;

export function getDb() {
  if (_db) return _db;

  // Ensure data directory exists
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  _db = new Database(DB_PATH);

  // Enable WAL mode for better concurrent read perf
  _db.pragma('journal_mode = WAL');

  // Schema
  _db.exec(`
    CREATE TABLE IF NOT EXISTS generated_components (
      cache_key     TEXT PRIMARY KEY,
      component_id  TEXT UNIQUE NOT NULL,
      source_code   TEXT NOT NULL,
      compiled_js   TEXT NOT NULL,
      created_at    INTEGER NOT NULL,
      hit_count     INTEGER NOT NULL DEFAULT 0,
      last_hit_at   INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_component_id
      ON generated_components(component_id);
  `);

  return _db;
}

export function saveComponent({ cacheKey, componentId, sourceCode, compiledJs }) {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO generated_components
      (cache_key, component_id, source_code, compiled_js, created_at, hit_count)
    VALUES (?, ?, ?, ?, ?, 0)
  `).run(cacheKey, componentId, sourceCode, compiledJs, Date.now());
}

export function getComponentByCacheKey(cacheKey) {
  const db = getDb();
  const row = db.prepare(
    'SELECT * FROM generated_components WHERE cache_key = ?'
  ).get(cacheKey);
  if (row) {
    db.prepare(
      'UPDATE generated_components SET hit_count = hit_count + 1, last_hit_at = ? WHERE cache_key = ?'
    ).run(Date.now(), cacheKey);
  }
  return row || null;
}

export function getComponentById(componentId) {
  const db = getDb();
  const row = db.prepare(
    'SELECT * FROM generated_components WHERE component_id = ?'
  ).get(componentId);
  if (row) {
    db.prepare(
      'UPDATE generated_components SET hit_count = hit_count + 1, last_hit_at = ? WHERE component_id = ?'
    ).run(Date.now(), componentId);
  }
  return row || null;
}

export function listComponents() {
  const db = getDb();
  return db.prepare(
    'SELECT cache_key, component_id, created_at, hit_count, last_hit_at FROM generated_components ORDER BY hit_count DESC'
  ).all();
}
