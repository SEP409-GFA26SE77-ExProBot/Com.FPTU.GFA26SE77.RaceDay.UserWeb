import { ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { HealthPledge, PLEDGE_BOX } from "@/components/registration/Pledge";

type Props = {
  /** true khi người đăng ký khai báo hộ người khác (đăng ký nhóm). */
  isProxy?: boolean;
  className?: string;
};

/** Cam kết khai báo sức khỏe đúng sự thật, dùng chung cho form cá nhân, form nhóm và nộp lại hồ sơ. */
export default function HealthDeclarationNote({ isProxy = false, className }: Props) {
  return (
    <div className={cn("flex items-start gap-3 rounded-lg border px-4 py-3", PLEDGE_BOX, className)}>
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden />
      <HealthPledge isProxy={isProxy} />
    </div>
  );
}
