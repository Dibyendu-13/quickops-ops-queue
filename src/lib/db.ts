import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import { seedDatabase } from "./seed";

export function openDatabase(
  filename: string,
  options: { seed?: boolean } = {}
): Database.Database {
  if (filename !== ":memory:") {
    fs.mkdirSync(path.dirname(filename), {
      recursive: true,
    });
  }

  const db = new Database(filename);

  try {
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
    db.pragma("journal_mode = WAL");

    db.transaction(() => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS metadata (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS agents (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          skills TEXT NOT NULL,
          capacityPoints INTEGER NOT NULL
            CHECK (capacityPoints >= 0)
        );

        CREATE TABLE IF NOT EXISTS requests (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL
            CHECK (length(title) BETWEEN 3 AND 120),
          priority INTEGER NOT NULL
            CHECK (priority BETWEEN 1 AND 3),
          skill TEXT NOT NULL
            CHECK (skill IN ('api','ui','data','security')),
          effortPoints INTEGER NOT NULL
            CHECK (effortPoints BETWEEN 1 AND 5),
          createdAt TEXT NOT NULL,
          assignedAgentId TEXT
            REFERENCES agents(id),
          unassignedReason TEXT
            CHECK (
              unassignedReason IS NULL OR
              unassignedReason IN (
                'no_matching_skill', 'no_capacity'
              )
            ),
          CHECK (
            assignedAgentId IS NULL OR
            unassignedReason IS NULL
          )
        );

        CREATE INDEX IF NOT EXISTS idx_request_queue
        ON requests (
          assignedAgentId, priority, createdAt, id
        );
      `);

      if (options.seed !== false) {
        seedDatabase(db);
      }
    }).immediate();

    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

const globalDatabase = globalThis as typeof globalThis & {
  quickOpsDatabase?: Database.Database;
};

export function getDatabase(): Database.Database {
  if (!globalDatabase.quickOpsDatabase) {
    const filename =
      process.env.DATABASE_PATH ||
      path.join(process.cwd(), "data", "queue.db");

    globalDatabase.quickOpsDatabase =
      openDatabase(filename);
  }

  return globalDatabase.quickOpsDatabase;
}
