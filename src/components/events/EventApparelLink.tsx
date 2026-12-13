import Link from "next/link";
import { ExternalLink } from "lucide-react";

export default function EventApparelLink({ eventId }: { eventId: string }) {
  return (
    <Link
      href={`/events/${eventId}#ao`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-orange-700 underline underline-offset-4 hover:text-orange-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
    >
      Xem mẫu áo, bảng size và mẫu BIB
      <ExternalLink className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">(mở trong tab mới)</span>
    </Link>
  );
}
