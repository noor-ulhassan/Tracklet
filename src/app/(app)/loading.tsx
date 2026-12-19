import { LoadingPage, SkHeader, SkList } from "@/components/app/skeletons";

/** Fallback for any page without its own loading screen. */
export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader />
      <SkList rows={5} />
    </LoadingPage>
  );
}
