"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CircleCheck,
  Loader2,
  MapPin,
  RotateCcw,
  Route,
  Search,
  UserPlus,
} from "lucide-react";
import {
  assignEventStaff,
  createOrganizerStaff,
  listStaffMapData,
  lookupOrganizerStaff,
  restoreOrganizerStaff,
} from "@/api/event-staff";
import type {
  EventStaffMemberDto,
  EventStaffRole,
  OrganizerStaffDto,
  StaffDistanceOption,
  StaffLookupResultDto,
  StaffRouteDto,
  StaffStationDto,
} from "@/dto/event-staff.dto";
import { toStationItems } from "@/dto/event-staff.dto";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import StationPicker from "@/components/organizer/StaffStationPicker";
import StaffCredentialsDialog, {
  type StaffCredentials,
} from "@/components/organizer/StaffCredentialsDialog";
import { getApiErrorMessage } from "@/lib/error";
import { stationDistanceId, stationsForDistance } from "@/lib/event-staff-stations";
import {
  EMAIL_PATTERN,
  STAFF_ACCOUNT_STATE_META,
  STAFF_ROLE_OPTIONS,
  organizerStaffHref,
  scheduleConflictText,
  staffAccountState,
  staffRoleLabel,
} from "@/lib/organizer-staff";
import { toastSuccess } from "@/lib/toast";

const StaffAssignmentMap = dynamic(
  () => import("@/components/organizer/StaffAssignmentMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center rounded-xl border border-border/60 bg-muted/30 text-sm text-muted-foreground">
        Đang tải bản đồ…
      </div>
    ),
  }
);

const PRIMARY_BTN =
  "bg-gradient-to-r from-orange-500 to-red-600 text-white hover:from-orange-400 hover:to-red-500";

/**
 * Thêm nhân sự theo email.
 * - Có eventId: tìm → (khôi phục / thêm lại / tạo mới nếu cần) → chọn 1 vị trí → Phân công vào giải.
 * - Không có eventId (trang Nhân sự của tôi): chỉ thêm hồ sơ vào danh sách, không chọn vị trí.
 * Sau khi khôi phục hoặc thêm hồ sơ, luôn tìm lại để BE tính lại trùng lịch và «đã có trong giải».
 */
export default function StaffAssignDialog({
  open,
  onOpenChange,
  eventId,
  eventMembers = [],
  distanceId = null,
  onAssigned,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Giải đang phân công; bỏ trống khi thêm từ trang Nhân sự của tôi. */
  eventId?: string;
  /** Phân công hiện có của giải (tô điểm đã có người trên bản đồ). */
  eventMembers?: EventStaffMemberDto[];
  /** Cự ly đang lọc ở trang phân công: bản đồ mở sẵn cự ly này cho tới khi chọn vị trí. */
  distanceId?: string | null;
  onAssigned?: (member: EventStaffMemberDto) => void;
  /** Hồ sơ vừa được thêm / khôi phục (trang Nhân sự của tôi). */
  onSaved?: (staff: OrganizerStaffDto) => void;
}) {
  const [email, setEmail] = useState("");
  const [lookup, setLookup] = useState<StaffLookupResultDto | null>(null);
  const [lookupEmail, setLookupEmail] = useState("");
  const [looking, setLooking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<EventStaffRole>("race-staff");
  const [password, setPassword] = useState("");

  const [stationId, setStationId] = useState("");
  /** Cự ly đã chọn trong form; trống = dùng cự ly đang lọc ở trang. */
  const [pickedDistanceId, setPickedDistanceId] = useState("");
  /** Vị trí của giải theo vai trò, lưu kèm khoá "eventId:role" đã tải. */
  const [stationData, setStationData] = useState<{
    key: string;
    stations: StaffStationDto[];
    routes: StaffRouteDto[];
    distances: StaffDistanceOption[];
    error: string | null;
  } | null>(null);
  const [credentials, setCredentials] = useState<StaffCredentials | null>(null);

  const lookupVersion = useRef(0);
  const assignMode = !!eventId;
  const working = looking || busy;

  const resetAll = () => {
    lookupVersion.current += 1;
    setEmail("");
    setLookup(null);
    setLookupEmail("");
    setLooking(false);
    setError(null);
    setFullName("");
    setPhone("");
    setRole("race-staff");
    setPassword("");
    setStationId("");
    setPickedDistanceId("");
  };

  const close = (next: boolean) => {
    if (busy) return;
    if (!next) resetAll();
    onOpenChange(next);
  };

  const runLookup = async (target: string) => {
    const value = target.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(value)) {
      setError("Email không hợp lệ.");
      return;
    }
    const version = ++lookupVersion.current;
    setLooking(true);
    setError(null);
    try {
      const result = await lookupOrganizerStaff(value, eventId);
      if (lookupVersion.current !== version) return;
      setLookup(result);
      setLookupEmail(value);
      setStationId("");
      if (result.status === "released" && result.role) setRole(result.role);
      if (result.status !== "found") {
        setFullName("");
        setPhone("");
        setPassword("");
      }
    } catch (e) {
      if (lookupVersion.current !== version) return;
      setLookup(null);
      setError(getApiErrorMessage(e, "Không tìm được nhân sự."));
    } finally {
      if (lookupVersion.current === version) setLooking(false);
    }
  };

  const found = lookup?.status === "found" ? lookup.staff ?? null : null;
  const conflicts = lookup?.conflicts ?? [];
  const canAssign =
    assignMode &&
    !!found &&
    !lookup?.alreadyInEvent &&
    conflicts.length === 0 &&
    !working;

  // Tải vị trí theo vai trò của nhân sự khi có thể phân công.
  const stationRole = canAssign ? found!.role : null;
  const stationKey = open && eventId && stationRole ? `${eventId}:${stationRole}` : null;
  useEffect(() => {
    if (!stationKey || !eventId || !stationRole) return;
    let cancelled = false;
    listStaffMapData(eventId, stationRole)
      .then((data) => {
        if (!cancelled) {
          setStationData({
            key: stationKey,
            stations: data.stations,
            routes: data.routes,
            distances: data.distances,
            error: null,
          });
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setStationData({
            key: stationKey,
            stations: [],
            routes: [],
            distances: [],
            error: getApiErrorMessage(e, "Không tải được vị trí của giải."),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [stationKey, eventId, stationRole]);
  const stationsReady = !!stationKey && stationData?.key === stationKey;
  const stations = stationsReady ? stationData.stations : [];
  const routes = stationsReady ? stationData.routes : [];
  const distances = stationsReady ? stationData.distances : [];
  const stationsLoading = !!stationKey && !stationsReady;
  const stationsError = stationsReady ? stationData.error : null;

  // Ổn định tham chiếu: bản đồ reset lựa chọn mỗi khi callback này đổi.
  const onMapSelect = useCallback((id: string | null) => setStationId(id ?? ""), []);

  // Mỗi nhân sự thuộc 1 cự ly: chọn trong form, mặc định là cự ly đang lọc ở trang.
  const chosenDistanceId =
    (pickedDistanceId && distances.some((d) => d.id === pickedDistanceId)
      ? pickedDistanceId
      : distanceId && distances.some((d) => d.id === distanceId)
        ? distanceId
        : null) ?? stationDistanceId(stations, stationId);
  const distanceStations = stationsForDistance(stations, chosenDistanceId);
  const needsDistance = distances.length > 0 && !chosenDistanceId;
  const mapDistanceId = chosenDistanceId;

  const pickDistance = (id: string) => {
    setPickedDistanceId(id);
    // Vị trí đang chọn thuộc cự ly khác thì bỏ.
    if (stationId.startsWith("map:") && stationDistanceId(stations, stationId) !== id) {
      setStationId("");
    }
  };

  const roleMembers = useMemo(
    () =>
      stationRole
        ? eventMembers.filter((m) => m.role === stationRole && m.status !== "revoked")
        : [],
    [eventMembers, stationRole]
  );

  const onRestore = async () => {
    const staff = lookup?.staff;
    if (!staff) return;
    setBusy(true);
    setError(null);
    try {
      const restored = await restoreOrganizerStaff(staff.id);
      toastSuccess(`Đã khôi phục ${restored.fullName}.`);
      onSaved?.(restored);
      await runLookup(lookupEmail);
    } catch (e) {
      setError(getApiErrorMessage(e, "Khôi phục thất bại."));
    } finally {
      setBusy(false);
    }
  };

  const onCreate = async () => {
    if (!lookup || (lookup.status !== "released" && lookup.status !== "not_found")) return;
    const name = fullName.trim();
    if (!name) {
      setError("Vui lòng nhập họ tên.");
      return;
    }
    const pwd = password.trim();
    if (lookup.status === "not_found" && pwd && pwd.length < 8) {
      setError("Mật khẩu tối thiểu 8 ký tự, hoặc để trống để hệ thống tạo.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await createOrganizerStaff({
        email: lookupEmail,
        fullName: name,
        phone: phone.trim() || null,
        role: lookup.status === "released" && lookup.role ? lookup.role : role,
        password: lookup.status === "not_found" ? pwd || null : null,
      });
      onSaved?.(result.staff);
      if (!result.reused && result.password) {
        setCredentials({
          title: "Đã tạo tài khoản nhân sự",
          fullName: result.staff.fullName,
          username: result.username || result.staff.username || "",
          password: result.password,
          emailSent: result.passwordSentByEmail,
        });
      } else {
        toastSuccess(
          `Đã thêm ${result.staff.fullName} vào danh sách. Nhân sự dùng lại tài khoản cũ (${result.staff.username || "username cũ"}).`
        );
      }
      if (assignMode) {
        await runLookup(lookupEmail);
      } else {
        resetAll();
        if (result.reused || !result.password) onOpenChange(false);
      }
    } catch (e) {
      setError(getApiErrorMessage(e, "Thêm nhân sự thất bại."));
      // Có thể Organizer khác vừa thêm email này: tìm lại để hiện đúng trạng thái.
      if ((e as { response?: { status?: number } })?.response?.status === 409) {
        void runLookup(lookupEmail);
      }
    } finally {
      setBusy(false);
    }
  };

  const onAssign = async () => {
    if (!eventId || !found || !canAssign || needsDistance) return;
    const items = toStationItems(stationId ? [stationId] : [], stations);
    setBusy(true);
    setError(null);
    try {
      const member = await assignEventStaff(eventId, {
        organizerStaffId: found.id,
        distanceId: chosenDistanceId,
        stationId: items[0]?.stationId ?? null,
        stationLabel: items[0]?.stationLabel ?? null,
        stations: items,
      });
      toastSuccess(`Đã phân công ${found.fullName} vào giải. Nhân sự sẽ nhận email thông báo.`);
      onAssigned?.(member);
      resetAll();
      onOpenChange(false);
    } catch (e) {
      setError(getApiErrorMessage(e, "Phân công thất bại."));
      void runLookup(lookupEmail);
    } finally {
      setBusy(false);
    }
  };

  const emailChanged = !!lookup && email.trim().toLowerCase() !== lookupEmail;

  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <p className="text-xs font-bold uppercase tracking-widest text-orange-500">
              {assignMode ? "Phân công vào giải" : "Nhân sự của tôi"}
            </p>
            <DialogTitle className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
              <UserPlus className="h-5 w-5 text-orange-500" /> Thêm nhân sự
            </DialogTitle>
            <DialogDescription>
              Nhập email của nhân sự. Mỗi email là một nhân sự với vai trò cố định; nhân sự mới sẽ nhận
              tài khoản qua email.
            </DialogDescription>
          </DialogHeader>

          <form
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              void runLookup(email);
            }}
          >
            <div className="grid min-w-0 flex-1 gap-1.5">
              <Label htmlFor="staff-assign-email" className="text-xs font-semibold">
                Email nhân sự
              </Label>
              <Input
                id="staff-assign-email"
                type="email"
                autoComplete="off"
                value={email}
                disabled={busy}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nhansu@example.com"
              />
            </div>
            <Button type="submit" variant="outline" disabled={working || !email.trim()}>
              {looking ? <Loader2 className="animate-spin" /> : <Search />} Tìm
            </Button>
          </form>

          {emailChanged ? (
            <p className="text-xs text-muted-foreground">
              Email đã thay đổi, bấm Tìm để kiểm tra lại.
            </p>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          {lookup && !emailChanged ? (
            <div className="space-y-3">
              {lookup.status === "found" && found ? (
                <FoundCard staff={found} />
              ) : null}

              {lookup.status === "found" && found && !assignMode ? (
                <p className="text-sm text-muted-foreground">
                  Nhân sự đã có trong danh sách của bạn.{" "}
                  <Link href={organizerStaffHref(found.id)} className="font-semibold text-orange-700 hover:underline">
                    Xem hồ sơ
                  </Link>
                </p>
              ) : null}

              {lookup.status === "found" && assignMode && lookup.alreadyInEvent ? (
                <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Nhân sự đã có trong giải này.
                </p>
              ) : null}

              {lookup.status === "found" && assignMode && conflicts.length > 0 ? (
                <div role="alert" className="space-y-1 text-sm font-semibold text-red-600">
                  {conflicts.map((c) => (
                    <p key={c.eventId}>{scheduleConflictText(c)}</p>
                  ))}
                </div>
              ) : null}

              {lookup.status === "removed" && lookup.staff ? (
                <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-sm">
                    <span className="font-semibold">{lookup.staff.fullName}</span> đã bị xoá khỏi danh sách
                    của bạn. Khôi phục để thêm lại; nhân sự dùng lại tài khoản cũ.
                  </p>
                  <Button type="button" onClick={() => void onRestore()} disabled={working} className={PRIMARY_BTN}>
                    {busy ? <Loader2 className="animate-spin" /> : <RotateCcw />} Khôi phục
                  </Button>
                </div>
              ) : null}

              {lookup.status === "taken" ? (
                <p role="alert" className="text-sm font-semibold text-red-600">
                  Email này đang là nhân sự của ban tổ chức khác.
                </p>
              ) : null}

              {lookup.status === "released" || lookup.status === "not_found" ? (
                <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-sm text-muted-foreground">
                    {lookup.status === "released"
                      ? "Email này từng là nhân sự của ban tổ chức khác và đã được giải phóng. Nhân sự sẽ dùng lại tài khoản và vai trò cũ, không cấp mật khẩu mới."
                      : "Chưa có nhân sự với email này. Tài khoản sẽ được gửi về email này."}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="staff-assign-name" className="text-xs font-semibold">
                        Họ tên *
                      </Label>
                      <Input
                        id="staff-assign-name"
                        value={fullName}
                        disabled={busy}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="staff-assign-phone" className="text-xs font-semibold">
                        Số điện thoại
                      </Label>
                      <Input
                        id="staff-assign-phone"
                        value={phone}
                        disabled={busy}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09xxxxxxxx"
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <span className="text-xs font-semibold">Vai trò {lookup.status === "released" ? "(giữ nguyên)" : "*"}</span>
                    <div role="radiogroup" aria-label="Vai trò" className="flex flex-wrap gap-2">
                      {STAFF_ROLE_OPTIONS.map((option) => {
                        const locked = lookup.status === "released";
                        const selected = (locked ? lookup.role : role) === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={busy || (locked && !selected)}
                            onClick={() => !locked && setRole(option.id)}
                            className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                              selected
                                ? "border-orange-400 bg-orange-500/15 text-orange-700"
                                : "border-border text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                    {lookup.status === "not_found" ? (
                      <p className="text-xs text-muted-foreground">Vai trò không đổi được sau khi tạo.</p>
                    ) : null}
                  </div>
                  {lookup.status === "not_found" ? (
                    <div className="grid gap-1.5">
                      <Label htmlFor="staff-assign-password" className="text-xs font-semibold">
                        Mật khẩu (tuỳ chọn)
                      </Label>
                      <Input
                        id="staff-assign-password"
                        value={password}
                        disabled={busy}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Để trống để hệ thống tạo"
                        className="font-mono"
                        autoComplete="new-password"
                      />
                    </div>
                  ) : null}
                  <Button type="button" onClick={() => void onCreate()} disabled={working} className={PRIMARY_BTN}>
                    {busy ? <Loader2 className="animate-spin" /> : <UserPlus />}
                    {lookup.status === "released" ? "Thêm vào danh sách" : "Tạo nhân sự"}
                  </Button>
                </div>
              ) : null}

              {canAssign ? (
                <div className="space-y-2">
                  {distances.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1 text-xs font-semibold">
                        <Route className="h-3.5 w-3.5 text-orange-500" /> Cự ly phụ trách *{" "}
                        <span className="font-normal text-muted-foreground">(mỗi nhân sự 1 cự ly)</span>
                      </p>
                      <div role="radiogroup" aria-label="Cự ly phụ trách" className="flex flex-wrap gap-1.5">
                        {distances.map((d) => {
                          const selected = chosenDistanceId === d.id;
                          return (
                            <button
                              key={d.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              disabled={busy}
                              onClick={() => pickDistance(d.id)}
                              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                                selected
                                  ? "border-orange-400 bg-orange-500/15 text-orange-700"
                                  : "border-border text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              {d.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                  <p className="flex items-center gap-1 text-xs font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-orange-500" />{" "}
                    {found!.role === "photographer" ? "Vị trí chính" : "Vị trí / nhiệm vụ"}{" "}
                    <span className="font-normal text-muted-foreground">
                      {found!.role === "photographer"
                        ? "(có thể chọn sau; vị trí phụ thêm ở thẻ nhân sự)"
                        : "(1 vị trí, có thể chọn sau)"}
                    </span>
                  </p>
                  {stationsError ? (
                    <p className="text-sm text-red-600">{stationsError}</p>
                  ) : null}
                  {stationsLoading ? (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin text-orange-500" /> Đang tải vị trí…
                    </p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      <StationPicker
                        variant="inline"
                        value={stationId}
                        stations={distanceStations}
                        disabled={busy || needsDistance}
                        onChange={(next) => setStationId(Array.isArray(next) ? next[0] ?? "" : next)}
                      />
                      <div className="min-w-0">
                        <StaffAssignmentMap
                          role={found!.role}
                          stations={stations}
                          routes={routes}
                          members={roleMembers}
                          distanceId={mapDistanceId}
                          selectedStationId={stationId || null}
                          onSelectStation={onMapSelect}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => close(false)}>
              Đóng
            </Button>
            {assignMode ? (
              <Button
                type="button"
                disabled={!canAssign || needsDistance}
                title={needsDistance ? "Chọn cự ly phụ trách trước" : undefined}
                onClick={() => void onAssign()}
                className={PRIMARY_BTN}
              >
                {busy ? <Loader2 className="animate-spin" /> : <CircleCheck />} Phân công
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StaffCredentialsDialog
        credentials={credentials}
        onClose={() => {
          setCredentials(null);
          if (!assignMode) onOpenChange(false);
        }}
      />
    </>
  );
}

function FoundCard({ staff }: { staff: OrganizerStaffDto }) {
  const state = STAFF_ACCOUNT_STATE_META[staffAccountState(staff)];
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-background p-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-bold">{staff.fullName}</p>
        <p className="truncate text-xs text-muted-foreground">
          {staffRoleLabel(staff.role)}
          {staff.username ? ` · @${staff.username}` : ""}
          {staff.phone ? ` · ${staff.phone}` : ""}
        </p>
      </div>
      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${state.className}`}>
        {state.label}
      </span>
    </div>
  );
}
