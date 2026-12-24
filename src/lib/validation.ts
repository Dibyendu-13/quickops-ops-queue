import { z } from "zod";
import { SKILLS } from "@/types";

export const createRequestSchema = z.object({
  title: z.string()
    .trim()
    .min(3, "Title must contain at least 3 characters.")
    .max(120, "Title cannot exceed 120 characters."),

  priority: z.literal([1, 2, 3], {
    error: "Priority must be 1, 2 or 3.",
  }),

  skill: z.enum(SKILLS, {
    error: "Select api, ui, data or security.",
  }),

  effortPoints: z.number()
    .int("Effort must be an integer.")
    .min(1, "Effort must be between 1 and 5.")
    .max(5, "Effort must be between 1 and 5."),
});
