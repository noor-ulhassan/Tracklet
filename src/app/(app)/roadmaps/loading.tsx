import { LoadingPage, SkHeader, SkList, SkTabs } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader />
      <SkTabs count={5} />
      <SkList rows={4} />
      <SkList rows={3} />
    </LoadingPage>
  );
}
