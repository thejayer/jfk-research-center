import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 96 }}>
      <Skeleton width={140} height={14} style={{ marginBottom: 28 }} />
      <div style={{ maxWidth: "68ch", marginBottom: 32 }}>
        <Skeleton width={90} height={12} style={{ marginBottom: 10 }} />
        <Skeleton width="62%" height={36} style={{ marginBottom: 14 }} />
        <SkeletonText lines={3} />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
          gap: 16,
        }}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} height={160} />
        ))}
      </div>
    </div>
  );
}
