import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDatabase } from "@/lib/db";
import { createRequest, listAgents, listRequests } from "@/lib/repository";
import { runAssignment } from "@/lib/assignment";

test("seeds once and keeps created requests and assignments across connections", () => {
  const dir = mkdtempSync(join(tmpdir(), "quickops-unit-"));
  const file = join(dir, "queue.db");
  let db = openDatabase(file);
  try {
    expect(listRequests(db)).toHaveLength(9);
    const request = createRequest({
      title: "Follow up on API", priority: 1, skill: "api", effortPoints: 1,
    }, db);
    expect(request).toMatchObject({ assignedAgentId: null, unassignedReason: null });
    expect(listRequests(db)).toContainEqual(request);
    runAssignment(db);
    const state = listRequests(db);
    expect(state.find(({ id }) => id === request.id)?.assignedAgentId).toBeTruthy();
    db.close();
    db = openDatabase(file);
    expect(listRequests(db)).toEqual(state);
    expect(listRequests(db)).toHaveLength(10);
    expect(listAgents(db)).toHaveLength(3);
  } finally {
    if (db.open) db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
