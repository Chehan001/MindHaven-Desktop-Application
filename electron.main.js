// electron.main.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');

// Use better-sqlite3 for simple sync operations
const Database = require('better-sqlite3');

let db;

function initDB() {
  const userData = app.getPath('userData');
  const dbPath = path.join(userData, 'focus_mood.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS UserPrefs (
      id INTEGER PRIMARY KEY,
      key TEXT UNIQUE,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS Session (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      start_ts INTEGER,
      end_ts INTEGER,
      type TEXT
    );
    CREATE TABLE IF NOT EXISTS MoodLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER,
      stress_score REAL,
      emotion_label TEXT,
      session_id INTEGER,
      note TEXT
    );
  `);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1000, height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  if (isDev) {
    win.loadURL('http://localhost:3000'); // or Vite default dev port
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  initDB();
  createWindow();

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

// IPC handlers
ipcMain.handle('db/insertMoodLog', (event, log) => {
  const stmt = db.prepare('INSERT INTO MoodLog (ts, stress_score, emotion_label, session_id, note) VALUES (?, ?, ?, ?, ?)');
  const info = stmt.run(log.ts, log.stress_score, log.emotion_label, log.session_id || null, log.note || null);
  return { id: info.lastInsertRowid };
});

ipcMain.handle('db/getRecentMood', (event, limit = 50) => {
  const rows = db.prepare('SELECT * FROM MoodLog ORDER BY ts DESC LIMIT ?').all(limit);
  return rows;
});

// Keep app quitting behavior standard
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
