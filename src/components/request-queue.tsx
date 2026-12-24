"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Agent, AssignmentSummary, RequestItem } from "@/types";
import { AssignmentResult, reasonLabels } from "./assignment-summary";
import { QueueFilters, type AssignmentFilter } from "./queue-filters";
import { RequestForm } from "./request-form";
import { loadQueue, post } from "@/lib/queue-client";

function Capacity({ agents, usage }: { agents: Agent[]; usage: Map<string, number> }) {
  return (
    <section className="panel capacity" aria-labelledby="capacity">
      <h2 id="capacity">Agent capacity</h2>
      <p className="muted">Workload across the operations team.</p>
      {agents.map((agent) => {
        const used = usage.get(agent.id) ?? 0;
        const remaining = agent.capacityPoints - used;
        return (
          <div className="agent" key={agent.id}>
            <div className="agent-heading">
              <span className="avatar" aria-hidden="true">{agent.name[0]}</span>
              <div><strong>{agent.name}</strong><div className="skills">{agent.skills.join(" · ")}</div></div>
              <span className="agent-used">{used} / {agent.capacityPoints} pts</span>
            </div>
            <progress aria-label={`${agent.name} capacity used`} value={used} max={agent.capacityPoints || 1} />
            <small>{remaining} {remaining === 1 ? "point" : "points"} remaining</small>
          </div>
        );
      })}
    </section>
  );
}

function QueueTable({ requests, names }: { requests: RequestItem[]; names: Map<string, string> }) {
  return (
    <table aria-label="Operations requests">
      <thead><tr>{["Request", "Priority", "Skill", "Effort", "Assignment"].map((label) => (
        <th key={label} scope="col">{label}</th>
      ))}</tr></thead>
      <tbody>
        {requests.map((request) => {
          const assigned = request.assignedAgentId !== null;
          const status = assigned ? "Assigned"
            : request.unassignedReason ? reasonLabels[request.unassignedReason] : "Awaiting assignment";
          return (
            <tr key={request.id}>
              <td className="request-title"><strong>{request.title}</strong><code>{request.id}</code></td>
              <td data-label="Priority"><span className={`badge p${request.priority}`}>P{request.priority}</span></td>
              <td data-label="Skill"><span className="skill">{request.skill}</span></td>
              <td data-label="Effort">{request.effortPoints} pts</td>
              <td data-label="Assignment" className="assignment-cell">
                <span className={`status ${assigned ? "assigned" : request.unassignedReason ? "blocked" : "waiting"}`}>{status}</span>
                {request.assignedAgentId && <span className="assignee">{names.get(request.assignedAgentId) ?? request.assignedAgentId}</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function RequestQueue() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadQueue>>>();
  const [loadError, setLoadError] = useState(false);
  const [priority, setPriority] = useState("all");
  const [assignment, setAssignment] = useState<AssignmentFilter>("all");
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<AssignmentSummary>();
  const [actionError, setActionError] = useState("");
  const lastLoad = useRef(0);

  const refresh = useCallback((signal?: AbortSignal) => {
    const load = ++lastLoad.current;
    return loadQueue(signal).then(
      (result) => {
        if (!signal?.aborted && load === lastLoad.current) {
          setData(result);
          setLoadError(false);
        }
      },
      () => {
        if (!signal?.aborted && load === lastLoad.current) setLoadError(true);
      },
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  function retry() {
    setLoadError(false);
    void refresh();
  }

  async function run() {
    setRunning(true);
    setSummary(undefined);
    setActionError("");
    try {
      setSummary(await post<AssignmentSummary>("/api/assignments/run"));
      await refresh();
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : "Assignment failed.");
    } finally {
      setRunning(false);
    }
  }

  const [agents, requests] = data ?? [[], []];
  const usage = new Map<string, number>();
  let assigned = 0;
  for (const request of requests) {
    if (request.assignedAgentId === null) continue;
    assigned++;
    usage.set(request.assignedAgentId, (usage.get(request.assignedAgentId) ?? 0) + request.effortPoints);
  }
  const capacity = agents.reduce((sum, agent) => sum + agent.capacityPoints - (usage.get(agent.id) ?? 0), 0);
  const filtered = requests.filter((request) =>
    (priority === "all" || String(request.priority) === priority) &&
    (assignment === "all" || (request.assignedAgentId !== null) === (assignment === "assigned"))
  );

  return (
    <>
      <header className="topbar"><div className="container brand"><span aria-hidden="true" className="brand-mark">↗</span> QuickOps</div></header>
      <main className="container dashboard">
        <div className="page-heading">
          <div><h1>Request Queue</h1><p className="muted">Triage incoming work and assign requests by skill and capacity.</p></div>
          <button type="button" className="primary" disabled={!data || running} onClick={run}>
            {running ? "Running assignment…" : "Run assignment"}
          </button>
        </div>

        {loadError && <div className="notice error" role="alert">
          {data ? "The latest queue could not be loaded. Showing the last successful refresh." : "Could not load the queue."}
          {" "}<button className="secondary" onClick={retry}>Retry</button>
        </div>}
        {!data && !loadError && <p role="status">Loading queue…</p>}
        {actionError && <p className="notice error" role="alert">{actionError}</p>}
        <div role="status">{summary && <AssignmentResult summary={summary} />}</div>

        {data && <>
          <dl className="stats" aria-label="Queue totals">
            <div><dt>Total requests</dt><dd>{requests.length}</dd></div>
            <div><dt>Assigned requests</dt><dd>{assigned}</dd></div>
            <div><dt>Unassigned requests</dt><dd>{requests.length - assigned}</dd></div>
            <div><dt>Remaining capacity</dt><dd>{capacity} <small>pts</small></dd></div>
          </dl>
          <div className="workspace">
            <section className="panel queue-panel" aria-labelledby="queue">
              <div className="queue-heading">
                <h2 id="queue">Operations requests</h2>
                <p className="muted">{filtered.length} of {requests.length} requests</p>
                <QueueFilters priority={priority} assignment={assignment} onPriority={setPriority} onAssignment={setAssignment} />
              </div>
              {filtered.length ? <QueueTable requests={filtered} names={new Map(agents.map((agent) => [agent.id, agent.name]))} />
                : <p className="empty">{requests.length ? "No requests match these filters." : "No requests in the queue yet."}</p>}
            </section>
            <aside className="sidebar">
              <RequestForm onCreate={async (input) => {
                await post<RequestItem>("/api/requests", input);
                await refresh();
              }} />
              <Capacity agents={agents} usage={usage} />
            </aside>
          </div>
        </>}
      </main>
    </>
  );
}
