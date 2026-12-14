import type { Metadata } from "next";
import Link from "next/link";
import { emailEnabled } from "@/lib/email";
import { ForgotForm } from "../forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Reset your password</h1>
      {emailEnabled ? (
        <>
          <p className="mt-1.5 mb-7 text-[0.95rem] text-muted-foreground">
            Enter your account email and we&apos;ll send you a link to choose a new one.
          </p>
          <ForgotForm />
        </>
      ) : (
        <p className="mt-3 text-[0.95rem] text-muted-foreground">
          Message one of your mentors. They can make you a reset link from your profile on the Mentees page, and it
          works for one hour.
        </p>
      )}
      <p className="mt-6 text-sm">
        <Link href="/login" className="font-medium text-pine hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
