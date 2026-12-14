import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "../forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  const value = Array.isArray(token) ? token[0] : token;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Choose a new password</h1>
      {value && !error ? (
        <>
          <p className="mt-1.5 mb-7 text-[0.95rem] text-muted-foreground">You&apos;ll sign in with it from now on.</p>
          <ResetForm token={value} />
        </>
      ) : (
        <p className="mt-3 text-[0.95rem] text-muted-foreground">
          This reset link has expired or was already used.{" "}
          <Link href="/forgot-password" className="font-medium text-pine hover:underline">
            Get a new one
          </Link>
          .
        </p>
      )}
    </>
  );
}
