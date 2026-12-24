import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { getDatabase } from "./db";
import type {
  Agent,
  Skill,
  RequestItem,
  CreateRequestInput,
} from "@/types";

type AgentRow = Omit<Agent, "skills"> & {
  skills: string;
};

export function listAgents(
  db: Database.Database = getDatabase()
): Agent[] {
  const rows = db.prepare(`
    SELECT * FROM agents ORDER BY id ASC
  `).all() as AgentRow[];

  return rows.map((row) => ({
    ...row,
    skills: JSON.parse(row.skills) as Skill[],
  }));
}

export function listRequests(
  db: Database.Database = getDatabase()
): RequestItem[] {
  return db.prepare(`
    SELECT * FROM requests
    ORDER BY priority ASC, createdAt ASC, id ASC
  `).all() as RequestItem[];
}

export function createRequest(
  input: CreateRequestInput,
  db: Database.Database = getDatabase()
): RequestItem {
  const request: RequestItem = {
    ...input,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    assignedAgentId: null,
    unassignedReason: null,
  };

  db.prepare(`
    INSERT INTO requests (
      id, title, priority, skill,
      effortPoints, createdAt,
      assignedAgentId, unassignedReason
    ) VALUES (
      @id, @title, @priority, @skill,
      @effortPoints, @createdAt,
      @assignedAgentId, @unassignedReason
    )
  `).run(request);

  return request;
}
