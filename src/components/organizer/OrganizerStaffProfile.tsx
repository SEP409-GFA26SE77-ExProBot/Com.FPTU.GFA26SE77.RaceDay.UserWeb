"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useState } from "react";
import {
  AlertTriangle,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  Pencil,
  RotateCcw,
  UserCheck,
  UserX,
} from "lucide-react";
import {
  getOrganizerStaff,
  lookupOrganizerStaff,
  provisionOrganizerStaff,
  removeOrganizerStaff,
  resetOrganizerStaffPassword,
  restoreOrganizerStaff,
  setOrganizerStaffLock,
  updateOrganizerStaff,
} from "@/api/event-staff";
import type { OrganizerStaffAssignmentDto } from "@/dto/event-staff.dto";
import { useDashboardResource } from "@/hooks/useDashboardResource";
import { Panel, RefreshButton, ResourceState } from "@/components/dashboard/DashboardUI";
import StaffCredentialsDialog, {
  type StaffCredentials,
} from "@/components/organizer/StaffCredentialsDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getApiErrorMessage } from "@/lib/error";
import {
  ASSIGNMENT_STATUS_META,
  EMAIL_PATTERN,
  STAFF_ACCOUNT_STATE_META,
  eventStaffHref,
  isInternalStaffEmail,
  staffAccountState,
  staffDateRange,
  staffRoleLabel,
  staffStationText,
} from "@/lib/organizer-staff";
import { PAGE_SHELL } from "@/lib/page-shell";
import { toastError, toastSuccess } from "@/lib/toast";

type ConfirmKind = "reset" | "lock" | "unlock" | "remove" | "provision";

const PRIMARY_BTN =
  "bg-gradient-to-r from-orange-500 to-red-600 text-white hover:from-orange-400 hover:to-red-500";

function dateTimeLabel(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value])
  );
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

/** Chi tiết một nhân sự của Organizer: hồ sơ, tài khoản và lịch phân công. */
export default function OrganizerStaffProfile({ staffId }: { staffId: string }) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<StaffCredentials | null>(null);
  const [provisionPassword, setProvisionPassword] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  // Hồ sơ đã xoá: tìm lại email, nếu đã thuộc Organizer khác («taken») thì ẩn nút Khôi phục.
  const loader = useCallback(async () => {
    const detail = await getOrganizerStaff(staffId);
    let emailTaken = false;
    if (detail.staff.status === "removed") {
      try {
        emailTaken = (await lookupOrganizerStaff(detail.staff.email)).status === "taken";
      } catch {
        emailTaken = false;
      }
    }
    return { detail, emailTaken };
  }, [staffId]);
  const resource = useDashboardResource(loader);
  const data = resource.data?.detail ?? null;
  const emailTaken = resource.data?.emailTaken ?? false;
  const reload = resource.reload;

  const staff = data?.staff ?? null;
  const accountState = staff ? staffAccountState(staff) : null;
  const removed = staff?.status === "removed";

  const openEdit = () => {
    if (!staff) return;
    setEditName(staff.fullName);
    setEditPhone(staff.phone || "");
    setEditEmail(staff.emailNeedsFix ? "" : staff.email);
    setEditError(null);
    setEditOpen(true);
  };

  const onSaveEdit = async () => {
    if (!staff) return;
    const name = editName.trim();
    if (!name) {
      setEditError("Vui lòng nhập họ tên.");
      return;
    }
    const mail = editEmail.trim().toLowerCase();
    if (staff.emailNeedsFix) {
      if (!EMAIL_PATTERN.test(mail) || isInternalStaffEmail(mail)) {
        setEditError("Vui lòng nhập email thật của nhân sự.");
        return;
      }
    }
    setBusy(true);
    setEditError(null);
    try {
      await updateOrganizerStaff(staff.id, {
        fullName: name,
        phone: editPhone.trim() || null,
        email: staff.emailNeedsFix ? mail : null,
      });
      toastSuccess("Đã cập nhật hồ sơ nhân sự.");
      setEditOpen(false);
      reload();
    } catch (e) {
      setEditError(getApiErrorMessage(e, "Cập nhật thất bại."));
    } finally {
      setBusy(false);
    }
  };

  const runConfirm = async () => {
    if (!staff || !confirm) return;
    setBusy(true);
    setActionError(null);
    try {
      if (confirm === "reset") {
        const r = await resetOrganizerStaffPassword(staff.id);
        setCredentials({
          title: "Đã đặt lại mật khẩu",
          fullName: staff.fullName,
          username: r.username || staff.username || "",
          password: r.password,
          emailSent: r.passwordSentByEmail,
        });
      } else if (confirm === "provision") {
        const pwd = provisionPassword.trim();
        if (pwd && pwd.length < 8) {
          setActionError("Mật khẩu tối thiểu 8 ký tự, hoặc để trống để hệ thống tạo.");
          return;
        }
        const r = await provisionOrganizerStaff(staff.id, pwd || undefined);
        setCredentials({
          title: "Đã cấp tài khoản",
          fullName: r.staff.fullName,
          username: r.username || r.staff.username || "",
          password: r.password || "",
          emailSent: r.passwordSentByEmail,
        });
      } else if (confirm === "lock" || confirm === "unlock") {
        await setOrganizerStaffLock(staff.id, confirm === "lock");
        toastSuccess(confirm === "lock" ? "Đã khoá tài khoản." : "Đã mở khoá tài khoản.");
      } else if (confirm === "remove") {
        const r = await removeOrganizerStaff(staff.id);
        toastSuccess(
          r.revokedAssignments > 0
            ? `Đã xoá ${staff.fullName} khỏi danh sách và gỡ khỏi ${r.revokedAssignments} giải sắp tới.`
            : `Đã xoá ${staff.fullName} khỏi danh sách.`
        );
      }
      setConfirm(null);
      setProvisionPassword("");
      reload();
    } catch (e) {
      setActionError(getApiErrorMessage(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  const onRestore = async () => {
    if (!staff) return;
    setBusy(true);
    try {
      const restored = await restoreOrganizerStaff(staff.id);
      toastSuccess(`Đã khôi phục ${restored.fullName}.`);
    } catch (e) {
      toastError(e, "Khôi phục thất bại.");
    } finally {
      setBusy(false);
      reload();
    }
  };

  const confirmText: Record<ConfirmKind, { title: string; body: string; action: string }> = {
    reset: {
      title: "Đặt lại mật khẩu?",
      body: "Mật khẩu được đặt về mật khẩu mặc định và gửi về email của nhân sự; nhân sự phải đổi mật khẩu khi đăng nhập lại.",
      action: "Đặt lại mật khẩu",
    },
    lock: {
      title: "Khoá tài khoản?",
      body: "Nhân sự không đăng nhập được cho tới khi bạn mở khoá. Các phân công vẫn giữ nguyên.",
      action: "Khoá",
    },
    unlock: {
      title: "Mở khoá tài khoản?",
      body: "Nhân sự đăng nhập lại được bằng mật khẩu hiện tại.",
      action: "Mở khoá",
    },
    remove: {
      title: "Xoá khỏi Organizer?",
      body: "Tài khoản sẽ bị khoá và nhân sự bị gỡ khỏi các giải sắp tới (lịch sử giải đã qua vẫn giữ). Sau khi xoá, Organizer khác có thể thêm email này. Bạn khôi phục được khi chưa ai thêm lại.",
      action: "Xoá khỏi Organizer",
    },
    provision: {
      title: "Cấp tài khoản đăng nhập?",
      body: "Hệ thống tạo tài khoản cho email này và gửi thông tin đăng nhập về email của nhân sự.",
      action: "Cấp tài khoản",
    },
  };

  return (
    <div className={`${PAGE_SHELL} space-y-5 py-6`}>
      <header className="space-y-3">
        <Link
          href="/my-events/staff"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-orange-700 hover:underline focus-visible:outline-2 focus-visible:outline-orange-600"
        >
          Quay lại danh sách nhân sự
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            {staff ? staff.fullName : "Hồ sơ nhân sự"}
          </h1>
          <RefreshButton onClick={reload} />
        </div>
      </header>

      <ResourceState loading={resource.loading} error={resource.error} retry={reload} />

      {staff && accountState ? (
        <>
          <Panel
            title="Hồ sơ"
            action={
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-bold ${STAFF_ACCOUNT_STATE_META[accountState].className}`}
              >
                {STAFF_ACCOUNT_STATE_META[accountState].label}
              </span>
            }
          >
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Họ tên" value={staff.fullName} />
              <Field
                label="Email"
                value={
                  <span className="flex flex-col gap-1">
                    <span className="break-all">
                      {isInternalStaffEmail(staff.email) ? "Chưa có email" : staff.email}
                    </span>
                    {staff.emailNeedsFix && !removed ? (
                      <span className="inline-flex w-fit items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        <AlertTriangle className="h-3 w-3" /> Email trùng, cần xử lý
                      </span>
                    ) : null}
                  </span>
                }
              />
              <Field label="Số điện thoại" value={staff.phone || "—"} />
              <Field label="Vai trò" value={`${staffRoleLabel(staff.role)} (cố định)`} />
              <Field
                label="Username"
                value={staff.username ? <span className="font-mono">@{staff.username}</span> : "—"}
              />
              <Field label="Đăng nhập lần đầu" value={dateTimeLabel(staff.activatedAt)} />
              <Field label="Thêm vào danh sách" value={dateTimeLabel(staff.createdAt)} />
              {removed ? <Field label="Đã xoá lúc" value={dateTimeLabel(staff.removedAt)} /> : null}
            </dl>

            {staff.onDutyEventName && !removed ? (
              <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Nhân sự đang làm việc ở giải đã bắt đầu «{staff.onDutyEventName}» nên chưa sửa thông tin hoặc xoá
                khỏi danh sách được. Bạn vẫn có thể đặt lại mật khẩu hoặc khoá tài khoản.
              </p>
            ) : null}

            {staff.emailNeedsFix && !removed ? (
              <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Hồ sơ đang dùng email tạm do trùng khi chuyển dữ liệu. Bấm «Sửa» để nhập email thật của
                nhân sự{staff.hasAccount ? "" : " trước khi cấp tài khoản"}.
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-2">
              {removed ? (
                emailTaken ? (
                  <p className="text-sm font-semibold text-red-600">
                    Email này đã là nhân sự của ban tổ chức khác, không khôi phục được.
                  </p>
                ) : (
                  <Button className={`min-h-11 gap-2 ${PRIMARY_BTN}`} disabled={busy} onClick={() => void onRestore()}>
                    {busy ? <Loader2 className="animate-spin" /> : <RotateCcw />} Khôi phục
                  </Button>
                )
              ) : (
                <>
                  <Button
                    variant="outline"
                    className="min-h-11 gap-2"
                    disabled={busy || !!staff.onDutyEventName}
                    title={staff.onDutyEventName ? "Giải đã bắt đầu, chưa sửa thông tin được" : undefined}
                    onClick={openEdit}
                  >
                    <Pencil /> Sửa
                  </Button>
                  {staff.hasAccount ? (
                    <>
                      <Button variant="outline" className="min-h-11 gap-2" disabled={busy} onClick={() => { setActionError(null); setConfirm("reset"); }}>
                        <KeyRound /> Đặt lại mật khẩu
                      </Button>
                      <Button
                        variant="outline"
                        className="min-h-11 gap-2"
                        disabled={busy}
                        onClick={() => { setActionError(null); setConfirm(staff.accountLocked ? "unlock" : "lock"); }}
                      >
                        {staff.accountLocked ? <><LockOpen /> Mở khoá</> : <><Lock /> Khoá</>}
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="outline"
                      className="min-h-11 gap-2"
                      disabled={busy || staff.emailNeedsFix}
                      title={staff.emailNeedsFix ? "Sửa email thật trước khi cấp tài khoản" : undefined}
                      onClick={() => { setActionError(null); setProvisionPassword(""); setConfirm("provision"); }}
                    >
                      <UserCheck /> Cấp tài khoản
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    className="min-h-11 gap-2"
                    disabled={busy || !!staff.onDutyEventName}
                    title={staff.onDutyEventName ? "Giải đã bắt đầu, chưa xoá khỏi danh sách được" : undefined}
                    onClick={() => { setActionError(null); setConfirm("remove"); }}
                  >
                    <UserX /> Xoá khỏi Organizer
                  </Button>
                </>
              )}
            </div>
          </Panel>

          <AssignmentTable
            title="Giải sắp tới"
            empty="Chưa được phân công giải nào sắp diễn ra."
            rows={data!.upcoming}
          />
          <AssignmentTable title="Giải đã qua" empty="Chưa có giải nào đã qua." rows={data!.past} />
        </>
      ) : null}

      <Dialog open={editOpen} onOpenChange={(open) => !busy && setEditOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sửa hồ sơ nhân sự</DialogTitle>
            <DialogDescription>
              Vai trò cố định, không đổi được.{" "}
              {staff?.emailNeedsFix
                ? "Nhập email thật để thay email tạm."
                : "Email là định danh của nhân sự nên không sửa ở đây."}
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void onSaveEdit();
            }}
          >
            {editError ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {editError}
              </p>
            ) : null}
            <div className="grid gap-1.5">
              <Label htmlFor="staff-edit-name">Họ tên *</Label>
              <Input id="staff-edit-name" value={editName} disabled={busy} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="staff-edit-phone">Số điện thoại</Label>
              <Input id="staff-edit-phone" value={editPhone} disabled={busy} onChange={(e) => setEditPhone(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="staff-edit-email">Email{staff?.emailNeedsFix ? " *" : ""}</Label>
              <Input
                id="staff-edit-email"
                type="email"
                value={editEmail}
                disabled={busy || !staff?.emailNeedsFix}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder={staff?.emailNeedsFix ? "nhansu@example.com" : undefined}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setEditOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={busy} className={PRIMARY_BTN}>
                {busy ? <Loader2 className="animate-spin" /> : null} Lưu
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirm} onOpenChange={(open) => !open && !busy && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          {confirm ? (
            <>
              <DialogHeader>
                <DialogTitle>{confirmText[confirm].title}</DialogTitle>
                <DialogDescription>
                  <span className="font-semibold text-foreground">{staff?.fullName}</span>
                  {": "}
                  {confirmText[confirm].body}
                </DialogDescription>
              </DialogHeader>
              {confirm === "provision" ? (
                <div className="grid gap-1.5">
                  <Label htmlFor="staff-provision-password">Mật khẩu (tuỳ chọn)</Label>
                  <Input
                    id="staff-provision-password"
                    value={provisionPassword}
                    disabled={busy}
                    onChange={(e) => setProvisionPassword(e.target.value)}
                    placeholder="Để trống để hệ thống tạo"
                    className="font-mono"
                    autoComplete="new-password"
                  />
                </div>
              ) : null}
              {actionError ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {actionError}
                </p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm(null)}>
                  Huỷ
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  variant={confirm === "remove" || confirm === "lock" ? "destructive" : "default"}
                  className={confirm === "remove" || confirm === "lock" ? undefined : PRIMARY_BTN}
                  onClick={() => void runConfirm()}
                >
                  {busy ? <Loader2 className="animate-spin" /> : null}
                  {confirmText[confirm].action}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <StaffCredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />
    </div>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold text-foreground">{value}</dd>
    </div>
  );
}

function AssignmentTable({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: OrganizerStaffAssignmentDto[];
}) {
  return (
    <Panel title={`${title} (${rows.length})`}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Giải</TableHead>
              <TableHead>Ngày</TableHead>
              <TableHead>Vị trí</TableHead>
              <TableHead>Phân công</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => {
              const meta = ASSIGNMENT_STATUS_META[a.status];
              return (
                <TableRow key={a.memberId}>
                  <TableCell className="font-semibold">
                    <Link href={eventStaffHref(a.eventId)} className="hover:text-orange-700 hover:underline">
                      {a.eventName}
                    </Link>
                    {a.eventStatus === "cancelled" ? (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">(đã huỷ)</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {staffDateRange(a.eventDate, a.endDate)}
                  </TableCell>
                  <TableCell>{staffStationText(a.stationLabel, a.stationId)}</TableCell>
                  <TableCell>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta?.className ?? ""}`}>
                      {meta?.label ?? a.status}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
