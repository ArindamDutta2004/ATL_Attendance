export function CardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="uiverse-card animate-pulse p-5"
        >
          <div className="h-4 w-24 rounded bg-slate-700/60" />
          <div className="mt-4 h-8 w-20 rounded bg-slate-700/70" />
          <div className="mt-3 h-3 w-32 rounded bg-slate-700/40" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="uiverse-card animate-pulse p-5 space-y-3">
      <div className="h-6 w-48 rounded bg-slate-700/60" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 w-full rounded-xl bg-slate-700/40" />
      ))}
    </div>
  );
}
