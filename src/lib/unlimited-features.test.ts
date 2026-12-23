import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

// Opt-in live regression checks. Use only a disposable account; seed at least
// three ended Speed Chat matches for it before running. Normal CI skips these.
const token = process.env["QUOTA_TEST_TOKEN"];
const userId = process.env["QUOTA_TEST_USER"];
const url = process.env["VITE_SUPABASE_URL"];
const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
describe.skipIf(!token || !userId || !url || !key)("unlimited feature usage", () => {
  const client = () => createClient(url!, key!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  it("allows a third bottle in one day", async () => {
    const db = client();
    for (let i = 0; i < 3; i++) {
      const { error } = await db.from("bottles").insert({ user_id: userId, body: `Unlimited bottle test ${i}` });
      expect(error).toBeNull();
    }
    const { count, error } = await db.from("bottles").select("id", { count: "exact", head: true }).eq("user_id", userId!);
    expect(error).toBeNull();
    expect(count).toBeGreaterThanOrEqual(3);
  });
  it("allows a sixth community message within one minute, including replies", async () => {
    const db = client();
    const started = new Date().toISOString();
    const { data, error } = await db.from("community_posts").insert({ user_id: userId, topic: "relationships", title: "Usage test", body: "Unlimited community test" }).select("id").single();
    expect(error).toBeNull();
    expect(data?.id).toBeTruthy();
    for (let i = 0; i < 5; i++) {
      const { error: replyError } = await db.from("community_posts").insert({ user_id: userId, topic: "relationships", parent_id: data!.id, body: `Unlimited reply test ${i}` });
      expect(replyError).toBeNull();
    }
    const { count, error: countError } = await db.from("community_posts").select("id", { count: "exact", head: true }).eq("user_id", userId!).gte("created_at", started);
    expect(countError).toBeNull();
    expect(count).toBe(6);
    expect(Date.now() - Date.parse(started)).toBeLessThan(60_000);
  });
  it("allows joining Speed Chat after three matches today", async () => {
    const db = client();
    const { count, error } = await db.from("speed_matches").select("id", { count: "exact", head: true }).eq("user_a", userId!).gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
    expect(error).toBeNull();
    expect(count).toBeGreaterThanOrEqual(3);
    const { error: joinError } = await db.rpc("speed_join");
    expect(joinError).toBeNull();
    expect((await db.rpc("speed_leave_queue")).error).toBeNull();
  });
});
