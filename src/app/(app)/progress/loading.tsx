import { LoadingPage, SkHeader, SkList, SkTabs } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader />
      <SkTabs />
      <SkList rows={6} />
    </LoadingPage>
  );
}
