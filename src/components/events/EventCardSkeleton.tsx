export default function EventCardSkeleton() {
  return (
    <div aria-hidden="true" className="h-full overflow-hidden rounded-xl border border-line bg-white">
      <div className="skeleton-shimmer aspect-[16/10] bg-wash" />
      <div className="space-y-3 p-4">
        <div className="skeleton-shimmer h-4 w-28 rounded bg-wash" />
        <div className="skeleton-shimmer h-5 w-4/5 rounded bg-wash" />
        <div className="skeleton-shimmer h-4 w-3/5 rounded bg-wash" />
        <div className="flex gap-1.5">
          <div className="h-5 w-10 rounded bg-wash" />
          <div className="h-5 w-10 rounded bg-wash" />
        </div>
        <div className="flex items-center justify-between border-t border-line pt-3">
          <div className="h-5 w-28 rounded bg-wash" />
          <div className="h-4 w-16 rounded bg-wash" />
        </div>
      </div>
    </div>
  );
}
