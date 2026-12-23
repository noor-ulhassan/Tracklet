import type { Metadata } from "next";
import { Suspense } from "react";
import { SkipIfSignedIn, SwitchLink } from "../after-login";
import { SignupForm } from "../forms";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <SkipIfSignedIn />
      <h1 className="font-heading text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-ink">Join your clan</h1>
      <p className="mt-1.5 mb-7 text-[0.95rem] text-muted-foreground">
        Use the email your mentor added. Admins sign up with their admin email.
      </p>
      <SignupForm google={false} />
      <p className="mt-6 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Suspense fallback={null}>
          <SwitchLink href="/login">Sign in</SwitchLink>
        </Suspense>
      </p>
    </>
  );
}
