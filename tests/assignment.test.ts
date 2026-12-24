import { afterEach, beforeEach, expect, test } from "vitest";
import type { Agent, SeedData } from "@/types";
import { openDatabase } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import { runAssignment } from "@/lib/assignment";
import { listRequests } from "@/lib/repository";

let db: ReturnType<typeof openDatabase>;
beforeEach(() => { db = openDatabase(":memory:", { seed: false }); });
afterEach(() => db.close());

const agent: Agent = { id: "A1", name: "First", skills: ["api", "ui"], capacityPoints: 2 };
const request: SeedData["requests"][number] = {
  id: "R1", title: "Fix service", skill: "api", priority: 2,
  effortPoints: 2, createdAt: "2026-11-10T09:00:00Z",
};

test("distinguishes skill mismatch from insufficient capacity", () => {
  seedDatabase(db, { agents: [agent], requests: [
    { ...request, skill: "security" },
    { ...request, id: "R2", effortPoints: 3 },
  ] });
  expect(runAssignment(db).remaining).toEqual([
    { id: "R1", reason: "no_matching_skill" },
    { id: "R2", reason: "no_capacity" },
  ]);
});

test("selects highest remaining capacity and breaks ties by lowest agent ID", () => {
  seedDatabase(db, { agents: [
    agent,
    { ...agent, id: "A2", capacityPoints: 4 },
    { ...agent, id: "A3", capacityPoints: 4 },
  ], requests: [request] });
  expect(runAssignment(db).newlyAssigned).toBe(1);
  expect(listRequests(db)[0].assignedAgentId).toBe("A2");
});

test.each<{ field: string; override: Partial<typeof request> }>([
  { field: "priority", override: { priority: 1, createdAt: "2026-11-11T09:00:00Z" } },
  { field: "timestamp", override: { createdAt: "2026-11-09T09:00:00Z" } },
  { field: "ID", override: {} },
])("uses $field to order competing requests", ({ override }) => {
  seedDatabase(db, { agents: [agent], requests: [
    { ...request, id: "R2" },
    { ...request, ...override },
  ] });
  runAssignment(db);
  const byId = Object.fromEntries(listRequests(db).map((item) => [item.id, item]));
  expect(byId.R1.assignedAgentId).toBe("A1");
  expect(byId.R2.unassignedReason).toBe("no_capacity");
});

test("existing cross-skill assignments count toward capacity and remain in place", () => {
  seedDatabase(db, { agents: [agent], requests: [request, { ...request, id: "R2", skill: "ui" }] });
  db.prepare("UPDATE requests SET assignedAgentId = ? WHERE id = ?").run("A1", "R2");
  expect(runAssignment(db).remaining).toEqual([{ id: "R1", reason: "no_capacity" }]);
  expect(listRequests(db)[1].assignedAgentId).toBe("A1");
});

test("clears a previous reason when the request can be assigned", () => {
  seedDatabase(db, { agents: [agent], requests: [request] });
  db.prepare("UPDATE requests SET unassignedReason = ? WHERE id = ?").run("no_capacity", "R1");
  runAssignment(db);
  expect(listRequests(db)[0]).toMatchObject({ assignedAgentId: "A1", unassignedReason: null });
});

test("verifies the complete seed trace and reruns without changing stored requests", () => {
  seedDatabase(db);
  const first = runAssignment(db);
  expect(first).toEqual({
    newlyAssigned: 6,
    unassignedIds: ["R105", "R106", "R108"],
    remaining: [
      { id: "R105", reason: "no_matching_skill" },
      { id: "R106", reason: "no_capacity" },
      { id: "R108", reason: "no_capacity" },
    ],
  });
  const stored = listRequests(db);
  expect(stored.map(({ id, assignedAgentId }) => [id, assignedAgentId])).toEqual([
    ["R101", "A2"], ["R103", "A3"], ["R105", null], ["R102", "A1"],
    ["R106", null], ["R107", "A1"], ["R108", null], ["R104", "A2"], ["R109", "A2"],
  ]);
  expect(runAssignment(db)).toEqual({ ...first, newlyAssigned: 0 });
  expect(listRequests(db)).toEqual(stored);
});
