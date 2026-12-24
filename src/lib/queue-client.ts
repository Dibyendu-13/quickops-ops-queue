import type { Agent, CreateRequestInput, RequestItem } from "@/types";

export type FieldErrors = Partial<Record<keyof CreateRequestInput, string[]>>;

export class QueueApiError extends Error {
  constructor(message: string, readonly fields: FieldErrors = {}) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { cache: "no-store", signal });
  if (!response.ok) throw new QueueApiError("Could not load the queue.");
  return response.json();
}

export function loadQueue(signal?: AbortSignal) {
  return Promise.all([
    get<Agent[]>("/api/agents", signal),
    get<RequestItem[]>("/api/requests", signal),
  ]);
}

export async function post<T>(path: string, input?: CreateRequestInput): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      ...(input && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
    });
  } catch {
    throw new QueueApiError("Could not reach the server. Refresh the queue before retrying.");
  }

  const body = await response.json().catch(() => {
    throw new QueueApiError("The server returned an unexpected response. Refresh the queue before retrying.");
  });
  if (!response.ok) throw new QueueApiError(body.error ?? "The operation failed.", body.fieldErrors);
  return body;
}
