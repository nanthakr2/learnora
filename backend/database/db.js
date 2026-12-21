const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const configuredDbPath = process.env.DATABASE_PATH || './database/portal.sqlite';
const dbPath = path.isAbsolute(configuredDbPath)
  ? configuredDbPath
  : path.resolve(__dirname, '..', configuredDbPath);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run('PRAGMA foreign_keys = ON');
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
    register_number TEXT UNIQUE NOT NULL, department TEXT NOT NULL, year TEXT NOT NULL,
    semester TEXT NOT NULL, password TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'admin', created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL,
    description TEXT, subject TEXT NOT NULL, department TEXT NOT NULL, semester TEXT NOT NULL,
    academic_year TEXT NOT NULL, original_filename TEXT NOT NULL, stored_filename TEXT NOT NULL,
    file_path TEXT NOT NULL, file_type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING'
      CHECK(status IN ('PENDING','APPROVED','REJECTED')),
    rejection_reason TEXT, reviewed_by INTEGER, uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TEXT, FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(reviewed_by) REFERENCES admins(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS downloads (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, material_id INTEGER NOT NULL,
    downloaded_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(material_id) REFERENCES materials(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS admin_activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id INTEGER NOT NULL, material_id INTEGER NOT NULL,
    action TEXT NOT NULL, rejection_reason TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(admin_id) REFERENCES admins(id), FOREIGN KEY(material_id) REFERENCES materials(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS ai_chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT, material_id INTEGER NOT NULL,
    chunk_index INTEGER NOT NULL, content TEXT NOT NULL,
    FOREIGN KEY(material_id) REFERENCES materials(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, material_id INTEGER,
    message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(material_id) REFERENCES materials(id)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS moderation_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT, material_id INTEGER NOT NULL, admin_id INTEGER NOT NULL,
    document_name TEXT NOT NULL, student_name TEXT NOT NULL, ai_result TEXT,
    human_decision TEXT NOT NULL, reason TEXT, previous_status TEXT,
    updated_status TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(material_id) REFERENCES materials(id), FOREIGN KEY(admin_id) REFERENCES admins(id)
  )`);
});

// Add columns without rebuilding the existing SQLite table. These statements are
// intentionally guarded because SQLite has no IF NOT EXISTS for ALTER TABLE.
const ensureMaterialColumn = (name, definition) => {
  db.all('PRAGMA table_info(materials)', (error, columns) => {
    if (error || columns.some(column => column.name === name)) return;
    db.run(`ALTER TABLE materials ADD COLUMN ${name} ${definition}`);
  });
};
ensureMaterialColumn('ai_status', "TEXT NOT NULL DEFAULT 'PROCESSING'");
ensureMaterialColumn('ai_report', 'TEXT');
ensureMaterialColumn('ai_reviewed_at', 'TEXT');

const run = (sql, params = []) => new Promise((resolve, reject) =>
  db.run(sql, params, function (err) { err ? reject(err) : resolve({ id: this.lastID, changes: this.changes }); }));
const get = (sql, params = []) => new Promise((resolve, reject) =>
  db.get(sql, params, (err, row) => err ? reject(err) : resolve(row)));
const all = (sql, params = []) => new Promise((resolve, reject) =>
  db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows)));

module.exports = { db, run, get, all };
