export type AssignmentFilter = "all" | "assigned" | "unassigned";

export function QueueFilters({ priority, assignment, onPriority, onAssignment }: {
  priority: string;
  assignment: AssignmentFilter;
  onPriority: (value: string) => void;
  onAssignment: (value: AssignmentFilter) => void;
}) {
  return (
    <div className="filters">
      <label>Priority filter
        <select value={priority} onChange={(event) => onPriority(event.target.value)}>
          <option value="all">All priorities</option>
          <option value="1">P1</option>
          <option value="2">P2</option>
          <option value="3">P3</option>
        </select>
      </label>
      <label>Assignment filter
        <select value={assignment} onChange={(event) => onAssignment(event.target.value as AssignmentFilter)}>
          <option value="all">All statuses</option>
          <option value="assigned">Assigned</option>
          <option value="unassigned">Unassigned</option>
        </select>
      </label>
      <button type="button" className="secondary" disabled={priority === "all" && assignment === "all"} onClick={() => {
        onPriority("all");
        onAssignment("all");
      }}>Clear filters</button>
    </div>
  );
}
