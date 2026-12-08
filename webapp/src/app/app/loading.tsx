// Shown while any agency page loads its data.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="جارٍ التحميل">
      <div className="mb-6 space-y-2">
        <div className="skeleton h-8 w-56" />
        <div className="skeleton h-4 w-80" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-m border border-line bg-surface p-4">
            <div className="skeleton h-3.5 w-24" />
            <div className="skeleton mt-3 h-7 w-20" />
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-m border border-line bg-surface p-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 border-b border-line/70 py-3 last:border-0">
            <div className="skeleton size-9 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3.5 w-1/3" />
              <div className="skeleton h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
