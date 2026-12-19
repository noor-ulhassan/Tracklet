import { LoadingPage, SkHeader, SkList, SkStats } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader />
      <SkStats count={3} />
      <SkList rows={5} />
    </LoadingPage>
  );
}
