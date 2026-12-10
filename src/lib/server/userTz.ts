import "server-only";
import { headers } from "next/headers";
import { DEFAULT_TZ, validTz } from "@/lib/tz";

/** (326) the time zone of where the customer is connected from (Vercel reads it from his internet address); Kuwait when unknown */
export async function requestTz(): Promise<string> {
  const h = await headers();
  return validTz(h.get("x-vercel-ip-timezone")) ?? DEFAULT_TZ;
}
