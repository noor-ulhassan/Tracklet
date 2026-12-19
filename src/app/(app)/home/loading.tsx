import { LoadingPage, SkHeader, SkList, SkPanel, SkSplit, SkStats } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkHeader />
      <SkStats />
      <SkSplit main={<SkList rows={4} />} side={<SkPanel lines={5} />} />
    </LoadingPage>
  );
}
