import { connection } from "next/server";
import { databaseResponse } from "@/lib/api";
import { listAgents } from "@/lib/repository";

export async function GET() {
  await connection();
  return databaseResponse(listAgents);
}
