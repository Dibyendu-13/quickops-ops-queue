import { connection } from "next/server";
import { z } from "zod";
import { databaseResponse } from "@/lib/api";
import { createRequest, listRequests } from "@/lib/repository";
import { createRequestSchema } from "@/lib/validation";

export async function GET() {
  await connection();
  return databaseResponse(listRequests);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a valid JSON request body." }, { status: 400 });
  }

  const result = createRequestSchema.safeParse(body);
  if (!result.success) {
    return Response.json({
      error: "Check the request fields and try again.",
      fieldErrors: z.flattenError(result.error).fieldErrors,
    }, { status: 400 });
  }

  return databaseResponse(() => createRequest(result.data), 201);
}
