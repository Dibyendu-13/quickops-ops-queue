import type { AssignmentSummary, UnassignedReason } from "@/types";

export const reasonLabels: Record<UnassignedReason, string> = {
  no_matching_skill: "No agent has this skill",
  no_capacity: "Insufficient capacity",
};

export function AssignmentResult({ summary }: { summary: AssignmentSummary }) {
  return (
    <div className="notice result">
      <strong>{summary.newlyAssigned} newly assigned</strong>
      <span>{summary.remaining.length} remain unassigned</span>
      {summary.remaining.length > 0 && (
        <ul>
          {summary.remaining.map(({ id, reason }) => (
            <li key={id}><code>{id}</code> {reasonLabels[reason]}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
