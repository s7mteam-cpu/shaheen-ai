"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** the customer's own identity colours from «هويتي» (his row only, by the database rules), for the look cards in the studios */
export function useBrandColors() {
  const [c, setC] = useState<string[]>([]);
  useEffect(() => {
    let dead = false;
    createClient().from("brand_kits").select("colors").maybeSingle().then(({ data }) => { if (!dead) setC(((data as { colors?: unknown[] } | null)?.colors ?? []).map(String).filter((x) => /^#[0-9a-f]{6}$/i.test(x))); }, () => {});
    return () => { dead = true; };
  }, []);
  return c;
}
