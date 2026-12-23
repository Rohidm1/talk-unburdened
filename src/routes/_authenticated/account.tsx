import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Gift, LogOut, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMyAccount, getMyChatSessions, updateAlias } from "@/lib/account.functions";
import { AppSettings, DeleteAccount } from "@/components/site/AccountExtras";
import { DailyFortune, InviteCard, WingsCard } from "@/components/site/Rewards";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Your Anontalk account — alias and chat history" },
      {
        name: "description",
        content:
          "Manage your Anontalk alias and review your anonymous chat history. Anontalk is free to use.",
      },
      { property: "og:title", content: "Your Anontalk account" },
      { property: "og:description", content: "Manage your alias and chat history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchAccount = useServerFn(getMyAccount);
  const fetchSessions = useServerFn(getMyChatSessions);
  const rename = useServerFn(updateAlias);
  const [alias, setAlias] = useState("");

  const account = useQuery({ queryKey: ["account"], queryFn: () => fetchAccount() });
  const sessions = useQuery({ queryKey: ["my-chat-sessions"], queryFn: () => fetchSessions() });

  const renameMutation = useMutation({
    mutationFn: (value: string) => rename({ data: { alias: value } }),
    onSuccess: () => {
      toast.success("Alias updated.");
      setAlias("");
      void queryClient.invalidateQueries({ queryKey: ["account"] });
    },
    onError: () => toast.error("Alias must be 2-24 characters."),
  });

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  const profile = account.data?.profile;
  const isBlocked = profile?.is_blocked ?? false;

  return (
    <main className="mx-auto w-full max-w-4xl px-5 pb-12 font-body">
      <div className="pt-12" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Hey {profile?.alias ?? "there"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in with a nickname. Only your alias is visible to chat partners.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/">Find a chat partner</Link>
          </Button>
          <Button variant="ghost" onClick={() => void signOut()}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </div>

      <section className="mt-8 grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-card p-6">
          <div className="flex items-center gap-2 text-primary">
            <Gift className="size-5" />
            <h2 className="font-display text-lg font-semibold">Free and unlimited</h2>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Anontalk is 100% free. Send as many messages as you like. There is nothing to buy and no limit to reach.
          </p>

          {isBlocked ? (
            <p className="mt-4 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              This account is on hold. Please contact support to restore chat access.
            </p>
          ) : null}

          <Button className="mt-5 min-h-12 w-full" asChild>
            <Link to="/">Start a chat</Link>
          </Button>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6">
          <h2 className="font-display text-lg font-semibold">Your alias</h2>
          <p className="mt-1 text-sm text-muted-foreground">Change how chat partners see you.</p>
          <div className="mt-4 flex flex-col gap-2">
            <Label htmlFor="alias">New alias</Label>
            <Input
              id="alias"
              value={alias}
              placeholder={profile?.alias ?? "Anon"}
              maxLength={24}
              onChange={(e) => setAlias(e.target.value)}
            />
            <Button
              className="mt-2"
              disabled={alias.trim().length < 2 || renameMutation.isPending}
              onClick={() => renameMutation.mutate(alias.trim())}
            >
              Save alias
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <MessageCircle className="size-5 text-primary" />
          <h2 className="font-display text-lg font-semibold">Recent chats</h2>
        </div>
        {sessions.data && sessions.data.length > 0 ? (
          <ul className="mt-4 divide-y divide-border">
            {sessions.data.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                <span className="text-muted-foreground">
                  {new Date(s.started_at).toLocaleString()}
                </span>
                <span className="tabular-nums">{s.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">No chats yet.</p>
        )}
      </section>
      <section className="mt-8 grid gap-5 md:grid-cols-2">
        <DailyFortune />
        <WingsCard />
        <div className="md:col-span-2"><InviteCard code={profile?.referral_code} /></div>
      </section>
      <AppSettings />
      <DeleteAccount />
    </main>
  );
}
