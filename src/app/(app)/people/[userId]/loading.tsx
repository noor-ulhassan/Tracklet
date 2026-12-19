import { LoadingPage, SkList, SkPanel, SkProfile, SkSplit, SkStats, SkTabs } from "@/components/app/skeletons";

export default function Loading() {
  return (
    <LoadingPage>
      <SkProfile />
      <SkTabs count={5} />
      <SkStats />
      <SkSplit main={<SkList rows={4} />} side={<SkPanel lines={4} />} />
    </LoadingPage>
  );
}
