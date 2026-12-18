"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

function Field({ id, label, hint, children }: { id: string; label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <Label htmlFor={id}>{label}</Label>
        {hint}
      </div>
      {children}
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-coral px-3 py-2.5 text-sm text-coral-ink">
      {message}
    </p>
  );
}

function Submit({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {children}
    </Button>
  );
}

function GoogleButton({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full bg-card"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          await authClient.signIn.social({ provider: "google", callbackURL: next });
        }}
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.1 5.1 0 0 1-2.2 3.4v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.2Z" />
          <path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.9A11 11 0 0 0 12 23Z" />
          <path fill="#FBBC05" d="M5.7 14c-.2-.7-.4-1.4-.4-2s.2-1.4.4-2V7.1H2a11 11 0 0 0 0 9.8L5.7 14Z" />
          <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2 7.1L5.7 10C6.6 7.4 9.1 5.4 12 5.4Z" />
        </svg>
        Continue with Google
      </Button>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>
    </>
  );
}

export function LoginForm({ next, google }: { next: string; google: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const { error } = await authClient.signIn.email({
        email: String(form.get("email")),
        password: String(form.get("password")),
      });
      if (error) {
        setError(error.status === 401 ? "That email and password don't match." : (error.message ?? "Couldn't sign in."));
        return;
      }
      router.push(next);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {google ? <GoogleButton next={next} /> : null}
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
      </Field>
      <Field
        id="password"
        label="Password"
        hint={
          <Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-ink hover:underline">
            Forgot it?
          </Link>
        }
      >
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <FormError message={error} />
      <Submit pending={pending}>Sign in</Submit>
    </form>
  );
}

export function SignupForm({
  next,
  google,
  lockedEmail,
  inviteToken,
  needsCode,
}: {
  next: string;
  google: boolean;
  lockedEmail?: string;
  inviteToken?: string;
  needsCode?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const { error } = await authClient.signUp.email(
        {
          name: String(form.get("name")).trim(),
          email: lockedEmail ?? String(form.get("email")).trim(),
          password: String(form.get("password")),
        },
        {
          headers: {
            ...(inviteToken ? { "x-invite-token": inviteToken } : {}),
            ...(needsCode ? { "x-join-code": String(form.get("code") ?? "") } : {}),
          },
        },
      );
      if (error) {
        setError(
          error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
            ? "There's already an account with this email. Sign in instead."
            : (error.message ?? "Couldn't create your account."),
        );
        return;
      }
      router.push(next);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {google ? <GoogleButton next={next} /> : null}
      <Field id="name" label="Full name">
        <Input id="name" name="name" autoComplete="name" required minLength={2} autoFocus />
      </Field>
      <Field id="email" label="Email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={lockedEmail}
          readOnly={Boolean(lockedEmail)}
          className={lockedEmail ? "bg-muted text-muted-foreground" : undefined}
        />
      </Field>
      <Field id="password" label="Password" hint={<span className="text-xs text-muted-foreground">8 characters or more</span>}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      {needsCode ? (
        <Field id="code" label="Join code" hint={<span className="text-xs text-muted-foreground">From your mentor</span>}>
          <Input id="code" name="code" autoComplete="off" required />
        </Field>
      ) : null}
      <FormError message={error} />
      <Submit pending={pending}>Create account</Submit>
    </form>
  );
}

export function ForgotForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (sent) {
    return (
      <p className="rounded-xl bg-mint px-4 py-3 text-sm text-mint-ink">
        If that email has an account, a reset link is on its way. It works for one hour.
      </p>
    );
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setError(null);
    start(async () => {
      const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
      if (error) return setError(error.message ?? "Couldn't send the link.");
      setSent(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
      </Field>
      <FormError message={error} />
      <Submit pending={pending}>Email me a reset link</Submit>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) return setError("The two passwords don't match.");
    setError(null);
    start(async () => {
      const { error } = await authClient.resetPassword({ newPassword: password, token });
      if (error) {
        setError(
          error.code === "INVALID_TOKEN"
            ? "This reset link has expired or was already used. Ask for a new one."
            : (error.message ?? "Couldn't reset your password."),
        );
        return;
      }
      router.push("/login?reset=1");
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field id="password" label="New password" hint={<span className="text-xs text-muted-foreground">8 characters or more</span>}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} autoFocus />
      </Field>
      <Field id="confirm" label="Type it again">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <FormError message={error} />
      <Submit pending={pending}>Save new password</Submit>
    </form>
  );
}
