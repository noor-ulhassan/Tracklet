import type { Metadata } from "next";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/safe-next";
import { ResetNotice, SkipIfSignedIn, SwitchLink } from "../after-login";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <SkipIfSignedIn />
      <h1 className="font-heading text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Welcome back</h1>
      <p className="mt-1.5 mb-7 text-[0.95rem] text-muted-foreground">Pick up where you left off.</p>
      <Suspense fallback={null}>
        <ResetNotice />
      </Suspense>
      <LoginForm google={googleEnabled} />
      <p className="mt-6 text-sm text-muted-foreground">
        Your mentor added you to a clan?{" "}
        <Suspense fallback={null}>
          <SwitchLink href="/signup">Create your account</SwitchLink>
        </Suspense>
      </p>
    </>
  );
}
