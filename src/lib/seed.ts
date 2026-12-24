import type Database from "better-sqlite3";
import type { SeedData } from "@/types";
import seedData from "../../data/seed.json";

export function seedDatabase(
  db: Database.Database,
  seed: SeedData = seedData as SeedData
): void {
  const seedTransaction = db.transaction(() => {
    const existing = db.prepare(
      "SELECT value FROM metadata WHERE key = ?"
    ).get("seeded_at");

    if (existing) return;

    const insertAgent = db.prepare(`
      INSERT INTO agents (
        id, name, skills, capacityPoints
      ) VALUES (?, ?, ?, ?)
    `);

    const insertRequest = db.prepare(`
      INSERT INTO requests (
        id, title, priority, skill,
        effortPoints, createdAt,
        assignedAgentId, unassignedReason
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)
    `);

    for (const agent of seed.agents) {
      insertAgent.run(
        agent.id,
        agent.name,
        JSON.stringify(agent.skills),
        agent.capacityPoints
      );
    }

    for (const request of seed.requests) {
      insertRequest.run(
        request.id,
        request.title,
        request.priority,
        request.skill,
        request.effortPoints,
        new Date(request.createdAt).toISOString()
      );
    }

    db.prepare(`
      INSERT INTO metadata (key, value)
      VALUES (?, ?)
    `).run("seeded_at", new Date().toISOString());
  });

  seedTransaction.immediate();
}
