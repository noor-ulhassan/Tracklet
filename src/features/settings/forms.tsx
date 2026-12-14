"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";
import { updateProfile } from "@/server/actions/account";

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function ProfileForm({
  initial,
}: {
  initial: { name: string; email: string; headline: string; github: string; linkedin: string; phone: string; city: string };
}) {
  const router = useRouter();
  const [pending, act] = useAction();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "");
    act(
      () =>
        updateProfile({
          name: get("name"),
          headline: get("headline"),
          github: get("github"),
          linkedin: get("linkedin"),
          phone: get("phone"),
          city: get("city"),
        }),
      { onSuccess: () => router.refresh() },
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
      <Field id="name" label="Full name">
        <Input id="name" name="name" defaultValue={initial.name} required minLength={2} autoComplete="name" />
      </Field>
      <Field id="email" label="Email" hint="Ask an admin if this needs to change.">
        <Input id="email" value={initial.email} readOnly disabled />
      </Field>
      <div className="sm:col-span-2">
        <Field id="headline" label="About you" hint="One line, like your degree or current role.">
          <Input id="headline" name="headline" defaultValue={initial.headline} placeholder="CS student at FAST, final year" maxLength={120} />
        </Field>
      </div>
      <Field id="github" label="GitHub username">
        <Input id="github" name="github" defaultValue={initial.github} placeholder="octocat" />
      </Field>
      <Field id="linkedin" label="LinkedIn profile link">
        <Input id="linkedin" name="linkedin" defaultValue={initial.linkedin} placeholder="https://linkedin.com/in/you" />
      </Field>
      <Field id="phone" label="Phone">
        <Input id="phone" name="phone" type="tel" defaultValue={initial.phone} autoComplete="tel" />
      </Field>
      <Field id="city" label="City">
        <Input id="city" name="city" defaultValue={initial.city} placeholder="Lahore" />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save profile
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const next = String(f.get("next"));
    if (next !== String(f.get("confirm"))) return setError("The new passwords don't match.");
    setError(null);
    start(async () => {
      const { error } = await authClient.changePassword({
        currentPassword: String(f.get("current")),
        newPassword: next,
        revokeOtherSessions: true,
      });
      if (error) {
        setError(error.code === "INVALID_PASSWORD" ? "Your current password isn't right." : (error.message ?? "Couldn't change your password."));
        return;
      }
      formEl.reset();
      toast.success("Password changed. Other devices were signed out.");
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2 sm:max-w-[calc(50%-0.625rem)]">
        <Field id="current" label="Current password">
          <Input id="current" name="current" type="password" required autoComplete="current-password" />
        </Field>
      </div>
      <Field id="next" label="New password" hint="8 characters or more.">
        <Input id="next" name="next" type="password" required minLength={8} autoComplete="new-password" />
      </Field>
      <Field id="confirm" label="Type it again">
        <Input id="confirm" name="confirm" type="password" required minLength={8} autoComplete="new-password" />
      </Field>
      {error ? (
        <p role="alert" className="rounded-lg bg-coral px-3 py-2.5 text-sm text-coral-ink sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="sm:col-span-2">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Change password
        </Button>
      </div>
    </form>
  );
}
