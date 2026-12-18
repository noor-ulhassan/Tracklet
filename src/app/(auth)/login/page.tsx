import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safeNext, googleEnabled } from "@/lib/safe-next";
import { getCurrentUser } from "@/server/session";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getCurrentUser()) redirect(next);

  return (
    <>
      <h1 className="font-heading text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Welcome back</h1>
      <p className="mt-1.5 mb-7 text-[0.95rem] text-muted-foreground">Pick up where you left off.</p>
      {params.reset ? (
        <p className="mb-5 rounded-lg bg-mint px-3 py-2.5 text-sm text-mint-ink">Password changed. Sign in with the new one.</p>
      ) : null}
      <LoginForm next={next} google={googleEnabled} />
      <p className="mt-6 text-sm text-muted-foreground">
        Got an invite link from your mentor? Open it to join, or{" "}
        <Link href={`/signup${params.next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-pine hover:underline">
          admins can create an account
        </Link>
      </p>
    </>
  );
}
