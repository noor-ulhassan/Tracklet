"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/lib/use-action";
import { createClan } from "@/server/actions/clans";
import { navigate } from "@/components/app/nav-progress";

export function CreateFirstClan() {
  const router = useRouter();
  const [pending, act] = useAction();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    act(
      () =>
        createClan({
          name: String(form.get("name")),
          track: String(form.get("track")),
          description: String(form.get("description")),
        }),
      { onSuccess: () => navigate(router, "/people") },
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-4 rounded-2xl border bg-card p-6">
      <div className="space-y-1.5">
        <Label htmlFor="name">Clan name</Label>
        <Input id="name" name="name" required minLength={2} placeholder="Happy Hash Clan" autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="track">Track</Label>
        <Input id="track" name="track" placeholder="Full Stack AI Engineering" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">What this clan works on</Label>
        <Textarea id="description" name="description" rows={3} placeholder="Optional. Mentees see this on their clan page." />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null}
        Create clan
      </Button>
    </form>
  );
}
