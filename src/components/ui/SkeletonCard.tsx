export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading records"
      className="glass-panel rounded-2xl p-5"
    >
      <div className="animate-pulse space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="h-4 w-40 rounded bg-slate-800" />
          <div className="h-5 w-20 rounded-full bg-slate-800" />
        </div>
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className="h-3 rounded bg-slate-800/80"
            style={{ width: `${Math.max(45, 95 - idx * 18)}%` }}
          />
        ))}
      </div>
    </div>
  );
}
