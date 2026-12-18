import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { getCurrentUser } from "@/server/session";
import { SignupForm } from "../forms";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getCurrentUser()) redirect(next);

  return (
    <>
      <h1 className="font-heading text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Join your clan</h1>
      <p className="mt-1.5 mb-7 text-[0.95rem] text-muted-foreground">
        Use the email your mentor added, plus the join code they shared. Admins sign up with their admin email.
      </p>
      <SignupForm next={next} google={false} needsCode={Boolean(process.env.JOIN_CODE?.trim())} />
      <p className="mt-6 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-pine hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
