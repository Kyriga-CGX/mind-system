import { Database } from "bun:sqlite";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const dbPath = path.join(os.homedir(), ".local", "share", "opencode", "opencode.db");
if (!fs.existsSync(dbPath)) {
  console.error("DB non trovato: " + dbPath);
  process.exit(1);
}

const mb = (n) => (n / 1048576).toFixed(1);
const before = fs.statSync(dbPath).size;
console.log("DB: " + dbPath);
console.log("Dimensione prima: " + mb(before) + " MB");

const db = new Database(dbPath, { create: false });
try {
  db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  db.exec("VACUUM;");
  const rows = db.query("PRAGMA integrity_check;").all();
  const ok = rows.length === 1 && Object.values(rows[0])[0] === "ok";
  const after = fs.statSync(dbPath).size;
  console.log("Dimensione dopo:  " + mb(after) + " MB");
  console.log("Recuperati:       " + mb(before - after) + " MB");
  console.log("integrity_check:  " + (ok ? "ok" : JSON.stringify(rows)));
  if (!ok) process.exit(2);
} finally {
  db.close();
}
