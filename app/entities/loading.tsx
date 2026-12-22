import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 96 }}>
      <Skeleton width={140} height={14} style={{ marginBottom: 28 }} />
      <div style={{ maxWidth: "74ch", marginBottom: 32 }}>
        <Skeleton width={90} height={12} style={{ marginBottom: 10 }} />
        <Skeleton width="65%" height={36} style={{ marginBottom: 14 }} />
        <SkeletonText lines={3} />
      </div>
      <Skeleton width="100%" height={48} style={{ maxWidth: 640, marginBottom: 24 }} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
          gap: 16,
        }}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonCard key={i} height={140} />
        ))}
      </div>
    </div>
  );
}
