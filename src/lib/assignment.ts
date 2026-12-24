import type Database from "better-sqlite3";
import type { AssignmentSummary, RequestItem } from "@/types";
import { getDatabase } from "./db";
import { listAgents } from "./repository";

export function runAssignment(db: Database.Database = getDatabase()): AssignmentSummary {
  return db.transaction(() => {
    const usage = db.prepare(`
      SELECT assignedAgentId, SUM(effortPoints) AS used
      FROM requests WHERE assignedAgentId IS NOT NULL GROUP BY assignedAgentId
    `).all() as { assignedAgentId: string; used: number }[];
    const used = new Map(usage.map(({ assignedAgentId, used }) => [assignedAgentId, used]));
    // listAgents orders by ID, so keeping the first equal candidate breaks ties.
    const agents = listAgents(db).map((agent) => ({
      ...agent,
      remaining: agent.capacityPoints - (used.get(agent.id) ?? 0),
    }));
    const queue = db.prepare(`
      SELECT * FROM requests WHERE assignedAgentId IS NULL
      ORDER BY priority, createdAt, id
    `).all() as RequestItem[];
    const assign = db.prepare(`
      UPDATE requests SET assignedAgentId = ?, unassignedReason = NULL WHERE id = ?
    `);
    const recordReason = db.prepare("UPDATE requests SET unassignedReason = ? WHERE id = ?");
    const remaining: AssignmentSummary["remaining"] = [];
    let newlyAssigned = 0;

    for (const request of queue) {
      const skilled = agents.filter((agent) => agent.skills.includes(request.skill));
      let selected: (typeof agents)[number] | undefined;
      for (const agent of skilled) {
        if (agent.remaining >= request.effortPoints &&
            (!selected || agent.remaining > selected.remaining)) {
          selected = agent;
        }
      }

      if (selected) {
        assign.run(selected.id, request.id);
        selected.remaining -= request.effortPoints;
        newlyAssigned++;
      } else {
        const reason = skilled.length ? "no_capacity" : "no_matching_skill";
        if (request.unassignedReason !== reason) recordReason.run(reason, request.id);
        remaining.push({ id: request.id, reason });
      }
    }

    return { newlyAssigned, unassignedIds: remaining.map(({ id }) => id), remaining };
  }).immediate();
}
