import { Badge } from "@/components/ui/badge";
import {
  getComplaintCategoryConfig,
  normalizeComplaintCategory,
} from "@/lib/complaints";

const CATEGORY_STYLES: Record<string, string> = {
  timing_result: "border-sky-200 bg-sky-50 text-sky-800",
  bib_checkin: "border-violet-200 bg-violet-50 text-violet-800",
  course_organization: "border-amber-200 bg-amber-50 text-amber-900",
  prize_award: "border-emerald-200 bg-emerald-50 text-emerald-800",
  other: "border-slate-200 bg-slate-50 text-slate-700",
};

export default function ComplaintCategoryBadge({
  category,
  compact = false,
}: {
  category?: string | null;
  compact?: boolean;
}) {
  const key = normalizeComplaintCategory(category);
  const config = getComplaintCategoryConfig(key);
  return (
    <Badge
      variant="outline"
      className={`rounded-full font-medium ${CATEGORY_STYLES[key] ?? CATEGORY_STYLES.other}`}
    >
      {compact ? config.shortLabel : config.label}
    </Badge>
  );
}
