"use client";

import { Copy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toastError, toastSuccess } from "@/lib/toast";

export interface StaffCredentials {
  title: string;
  fullName: string;
  username: string;
  password: string;
  emailSent: boolean;
}

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toastSuccess(`Đã sao chép ${label}.`);
  } catch {
    toastError(null, "Không sao chép được, hãy bôi đen và sao chép thủ công.");
  }
}

/** Hiện tên đăng nhập + mật khẩu sau khi tạo tài khoản / cấp tài khoản / đặt lại mật khẩu. */
export default function StaffCredentialsDialog({
  credentials,
  onClose,
}: {
  credentials: StaffCredentials | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!credentials} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {credentials ? (
          <>
            <DialogHeader>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                {credentials.title}
              </p>
              <DialogTitle className="text-lg font-extrabold tracking-tight">
                Thông tin đăng nhập: {credentials.fullName}
              </DialogTitle>
              <DialogDescription>
                {credentials.emailSent
                  ? "Hệ thống đã gửi thông tin này về email của nhân sự. Bên dưới là bản để bạn bàn giao nếu cần."
                  : "Chưa gửi được email. Hãy sao chép tên đăng nhập và mật khẩu bên dưới để gửi cho nhân sự."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-4 text-sm">
              {[
                { label: "Tên đăng nhập", value: credentials.username, copy: "tên đăng nhập", accent: false },
                { label: "Mật khẩu", value: credentials.password, copy: "mật khẩu", accent: true },
              ].map((row, index) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between gap-2 ${index > 0 ? "border-t border-border/60 pt-2.5" : ""}`}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {row.label}
                    </p>
                    <p
                      className={`break-all font-mono text-base font-extrabold ${row.accent ? "text-orange-700" : "text-foreground"}`}
                    >
                      {row.value || "—"}
                    </p>
                  </div>
                  {row.value ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void copyText(row.value, row.copy)}
                    >
                      <Copy /> Sao chép
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  void copyText(
                    `Tên đăng nhập: ${credentials.username}\nMật khẩu: ${credentials.password}`,
                    "tài khoản và mật khẩu"
                  )
                }
              >
                <Copy /> Sao chép tất cả
              </Button>
              <Button
                type="button"
                onClick={onClose}
                className="bg-gradient-to-r from-orange-500 to-red-600 text-white hover:from-orange-400 hover:to-red-500"
              >
                Đã ghi nhận
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
