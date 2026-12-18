import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-semibold text-ink">We can&apos;t find that page</h1>
      <p className="mt-2 text-sm text-muted-foreground">It may have been deleted, or the link is for someone else.</p>
      <Link href="/home" className={buttonVariants({ className: "mt-5" })}>
        Back to home
      </Link>
    </div>
  );
}
