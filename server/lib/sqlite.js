import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const initSqlJs = require('sql.js');
const distDir = path.dirname(require.resolve('sql.js'));
const SQL = await initSqlJs({ locateFile: (file) => path.join(distDir, file) });

const WRITE_SQL = /^\s*(select|pragma|explain)\b/i;

/**
 * Synchronous SQLite wrapper over sql.js (SQLite compiled to WebAssembly).
 * Exposes the small part of the better-sqlite3 API used by this project:
 *   db.prepare(sql).get/all/run(...params), db.exec(sql), db.pragma(str)
 * The database is a real SQLite file on disk: it is loaded into memory at
 * startup and flushed atomically after writes.
 */
class Statement {
  constructor(database, sql) {
    this.database = database;
    this.sql = sql;
  }

  _run(args, mode) {
    const params = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
    const raw = this.database.raw;
    let stmt;
    try {
      stmt = raw.prepare(this.sql);
      if (params.length) stmt.bind(params);
      if (mode === 'run') {
        stmt.step();
        stmt.free();
        this.database.markDirty();
        return {
          changes: raw.getRowsModified(),
          lastInsertRowid: this.database.lastInsertRowid(),
        };
      }
      if (mode === 'get') {
        const row = stmt.step() ? stmt.getAsObject() : undefined;
        stmt.free();
        return row;
      }
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      stmt.free();
      return rows;
    } catch (err) {
      try {
        stmt?.free();
      } catch {
        /* statement already released */
      }
      throw err;
    }
  }

  get(...args) {
    return this._run(args, 'get');
  }

  all(...args) {
    return this._run(args, 'all');
  }

  run(...args) {
    return this._run(args, 'run');
  }
}

class Database {
  constructor(file) {
    this.file = file;
    this.dirty = false;
    this.timer = null;
    this.raw = fs.existsSync(file) ? new SQL.Database(fs.readFileSync(file)) : new SQL.Database();
    this.raw.run('PRAGMA foreign_keys = ON');
    const flush = () => this.flush();
    process.on('exit', flush);
    process.on('SIGINT', () => {
      flush();
      process.exit(0);
    });
    process.on('SIGTERM', () => {
      flush();
      process.exit(0);
    });
    this.interval = setInterval(flush, 5000);
    if (typeof this.interval.unref === 'function') this.interval.unref();
  }

  pragma(statement) {
    try {
      this.raw.exec(`PRAGMA ${statement}`);
    } catch {
      /* journal modes other than memory are not available in WASM SQLite */
    }
    return this;
  }

  exec(sql) {
    this.raw.exec(sql);
    if (!WRITE_SQL.test(sql)) this.markDirty();
    return this;
  }

  prepare(sql) {
    return new Statement(this, sql);
  }

  lastInsertRowid() {
    const res = this.raw.exec('SELECT last_insert_rowid() AS id');
    return res?.[0]?.values?.[0]?.[0] ?? 0;
  }

  markDirty() {
    this.dirty = true;
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, 40);
    if (typeof this.timer.unref === 'function') this.timer.unref();
  }

  flush() {
    if (!this.dirty) return;
    const data = Buffer.from(this.raw.export());
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, this.file);
    this.dirty = false;
  }

  close() {
    this.flush();
    this.raw.close();
  }
}

export default Database;
