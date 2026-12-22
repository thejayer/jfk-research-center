import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="container" style={{ paddingTop: 28, paddingBottom: 96 }}>
      <Skeleton width={140} height={14} style={{ marginBottom: 32 }} />
      <div style={{ maxWidth: "68ch", marginBottom: 28 }}>
        <Skeleton width={110} height={12} style={{ marginBottom: 10 }} />
        <Skeleton width="72%" height={36} style={{ marginBottom: 14 }} />
        <SkeletonText lines={2} />
      </div>
      <Skeleton width="100%" height={48} style={{ maxWidth: 640, marginBottom: 16 }} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
          gap: 16,
          marginTop: 28,
        }}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} height={180} />
        ))}
      </div>
    </div>
  );
}
