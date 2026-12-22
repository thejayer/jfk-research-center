import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 96 }}>
      <Skeleton width={160} height={14} style={{ marginBottom: 28 }} />
      <div style={{ maxWidth: "68ch", marginBottom: 32 }}>
        <Skeleton width={120} height={12} style={{ marginBottom: 10 }} />
        <Skeleton width="68%" height={36} style={{ marginBottom: 14 }} />
        <SkeletonText lines={3} />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
          gap: 16,
        }}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} height={150} />
        ))}
      </div>
    </div>
  );
}
