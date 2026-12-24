import { expect, test } from "vitest";
import { createRequestSchema } from "@/lib/validation";

const valid = { title: "Fix service", skill: "api", priority: 1, effortPoints: 2 };

test("accepts valid input and trims title", () => {
  expect(createRequestSchema.parse({ ...valid, title: "  Fix service  " })).toEqual(valid);
});

test.each([
  { title: " ab " }, { title: "x".repeat(121) }, { priority: 4 }, { skill: "other" },
  { effortPoints: 0 }, { effortPoints: 6 }, { effortPoints: 1.5 }, { priority: 1.5 },
  { priority: "1" }, { effortPoints: "2" }, { title: undefined },
])("rejects invalid field values %j", (override) => {
  expect(createRequestSchema.safeParse({ ...valid, ...override }).success).toBe(false);
});

test("strips generated fields from incoming data", () => {
  expect(createRequestSchema.parse({
    ...valid, id: "custom", createdAt: "yesterday", assignedAgentId: "A1",
  })).toEqual(valid);
});
