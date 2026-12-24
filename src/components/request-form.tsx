import { useState, type FormEvent } from "react";
import { createRequestSchema } from "@/lib/validation";
import { SKILLS, type CreateRequestInput } from "@/types";
import { z } from "zod";

import { QueueApiError, type FieldErrors } from "@/lib/queue-client";

export function RequestForm({ onCreate }: { onCreate: (input: CreateRequestInput) => Promise<void> }) {
  const [fields, setFields] = useState<FieldErrors>({});
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; error: boolean }>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const result = createRequestSchema.safeParse({
      title: values.get("title"),
      priority: Number(values.get("priority")),
      skill: values.get("skill"),
      effortPoints: Number(values.get("effortPoints")),
    });
    setFeedbackMessage(undefined);
    setFields({});
    if (!result.success) {
      setFields(z.flattenError(result.error).fieldErrors);
      setFeedbackMessage({ text: "Check the highlighted fields.", error: true });
      return;
    }

    setPending(true);
    try {
      await onCreate(result.data);
      form.reset();
      setFeedbackMessage({ text: "Request created.", error: false });
    } catch (failure) {
      if (failure instanceof QueueApiError) setFields(failure.fields);
      setFeedbackMessage({
        text: failure instanceof Error ? failure.message : "Could not create the request.",
        error: true,
      });
    } finally {
      setPending(false);
    }
  }

  function feedback(field: keyof CreateRequestInput) {
    return fields[field]?.[0] && <span className="field-error" id={`${field}-error`}>{fields[field][0]}</span>;
  }

  function accessibility(field: keyof CreateRequestInput) {
    return {
      "aria-invalid": Boolean(fields[field]?.length),
      "aria-describedby": fields[field]?.length ? `${field}-error` : undefined,
    };
  }

  return (
    <section className="panel form-panel" aria-labelledby="new-request">
      <h2 id="new-request">New request</h2>
      <p className="muted">Add a request to the triage queue.</p>
      <form noValidate onSubmit={submit}>
        <label>Request title
          <input name="title" placeholder="e.g. Investigate export delay" required {...accessibility("title")} />
          {feedback("title")}
        </label>
        <div className="form-pair">
          <label>Priority
            <select name="priority" defaultValue="2" {...accessibility("priority")}>
              <option value="1">P1 · High</option>
              <option value="2">P2 · Normal</option>
              <option value="3">P3 · Low</option>
            </select>
            {feedback("priority")}
          </label>
          <label>Required skill
            <select name="skill" {...accessibility("skill")}>
              {SKILLS.map((skill) => <option key={skill} value={skill}>{skill.toUpperCase()}</option>)}
            </select>
            {feedback("skill")}
          </label>
        </div>
        <label>Effort points
          <select name="effortPoints" {...accessibility("effortPoints")}>
            {[1, 2, 3, 4, 5].map((value) => <option key={value}>{value}</option>)}
          </select>
          {feedback("effortPoints")}
        </label>
        <button className="primary" disabled={pending}>{pending ? "Creating…" : "Create request"}</button>
        {feedbackMessage && (
          <p role={feedbackMessage.error ? "alert" : "status"} className={feedbackMessage.error ? "field-error" : "success"}>
            {feedbackMessage.text}
          </p>
        )}
      </form>
    </section>
  );
}
