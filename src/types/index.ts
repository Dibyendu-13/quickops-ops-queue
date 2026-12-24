export const SKILLS = ["api", "ui", "data", "security"] as const;

export type Skill = (typeof SKILLS)[number];
export type Priority = 1 | 2 | 3;

export type UnassignedReason =
  | "no_matching_skill"
  | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
}

export interface RequestItem {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
  createdAt: string;
  assignedAgentId: string | null;
  unassignedReason: UnassignedReason | null;
}

export interface CreateRequestInput {
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
}

export interface AssignmentSummary {
  newlyAssigned: number;
  unassignedIds: string[];
  remaining: {
    id: string;
    reason: UnassignedReason;
  }[];
}

export interface SeedData {
  agents: Agent[];
  requests: Omit<
    RequestItem,
    "assignedAgentId" | "unassignedReason"
  >[];
}
