import Link from "next/link";
import { cn } from "@/lib/utils";

type Props = {
  /** true khi người đăng ký khai báo hộ người khác (đăng ký nhóm). */
  isProxy?: boolean;
  className?: string;
};

/** Cam kết khai báo sức khỏe đúng sự thật, dùng chung cho form cá nhân và form nhóm. */
export default function HealthDeclarationNote({ isProxy = false, className }: Props) {
  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      <strong className="font-semibold text-foreground">Cam kết:</strong>{" "}
      {isProxy
        ? "Tôi được người này đồng ý cho khai báo hộ, cam kết thông tin sức khỏe là đúng sự thật và tự chịu toàn bộ trách nhiệm nếu khai báo sai."
        : "Tôi cam kết thông tin sức khỏe khai báo là đúng sự thật và tự chịu toàn bộ trách nhiệm nếu khai báo sai."}{" "}
      <Link
        href="/terms#dieu-3"
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        Xem điều khoản
        <span className="sr-only"> (mở trong tab mới)</span>
      </Link>
    </p>
  );
}
