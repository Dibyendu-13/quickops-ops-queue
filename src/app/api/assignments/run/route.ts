import { databaseResponse } from "@/lib/api";
import { runAssignment } from "@/lib/assignment";

export function POST() {
  return databaseResponse(runAssignment);
}
