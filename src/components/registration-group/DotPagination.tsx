"use client";

type Props = {
  total: number;
  current: number;
  /** Người đã nhập hợp lệ (chấm đặc màu cam). */
  completed: boolean[];
  /** Cho bấm chấm để nhảy tới người đã nhập xong hoặc người kế tiếp. */
  onSelect?: (index: number) => void;
  /** Thêm 1 chấm cuối cho bước «Xác nhận». */
  withReviewDot?: boolean;
};

/** Phân trang dạng chấm: ● đang nhập (dài), ● đã xong, ○ chưa nhập. */
export default function DotPagination({
  total,
  current,
  completed,
  onSelect,
  withReviewDot,
}: Props) {
  const count = total + (withReviewDot ? 1 : 0);
  const firstOpen = completed.findIndex((c) => !c);
  const reachable = (i: number) =>
    i < total ? completed[i] || i === firstOpen || i <= current : completed.every(Boolean);

  return (
    <nav className="flex flex-wrap items-center justify-center gap-0.5" aria-label="Chuyển người">
      {Array.from({ length: count }).map((_, i) => {
        const active = i === current;
        const done = i < total ? completed[i] : false;
        const isReview = i === total;
        const canGo = Boolean(onSelect) && reachable(i) && !active;
        const name = isReview ? "Xác nhận" : `Người ${i + 1}`;
        const state = active ? "đang nhập" : done ? "đã nhập xong" : isReview ? "" : "chưa nhập";
        return (
          // Vùng bấm 24px, chấm hiển thị vẫn nhỏ.
          <button
            key={i}
            type="button"
            disabled={!canGo}
            onClick={() => onSelect?.(i)}
            aria-current={active ? "step" : undefined}
            aria-label={state ? `${name}, ${state}` : name}
            title={name}
            className={`group flex h-6 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 ${
              active ? "min-w-8" : "min-w-6"
            } ${canGo ? "cursor-pointer" : "cursor-default"}`}
          >
            <span
              aria-hidden
              className={`block h-2.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                active
                  ? "w-7 bg-orange-500"
                  : done
                    ? "w-2.5 bg-orange-400 group-hover:bg-orange-500"
                    : isReview
                      ? "w-2.5 border-2 border-orange-300 bg-transparent"
                      : "w-2.5 bg-muted-foreground/30"
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
