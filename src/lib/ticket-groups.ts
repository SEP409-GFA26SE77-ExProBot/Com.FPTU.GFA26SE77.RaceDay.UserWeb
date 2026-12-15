import type { RegistrationDto } from "@/dto/event.dto";

/** Một mục trên trang «Vé của tôi»: vé lẻ, hoặc cả nhóm đăng ký gộp thành một thẻ. */
export type TicketEntry =
  | { kind: "single"; key: string; reg: RegistrationDto }
  | {
      kind: "group";
      key: string;
      /** Toàn bộ thành viên, không phụ thuộc bộ lọc. */
      members: RegistrationDto[];
      /** Thành viên khớp bộ lọc trạng thái. */
      matches: RegistrationDto[];
    };

/** Gộp vé theo `groupId`, giữ thứ tự API (nhóm đứng ở vị trí của thành viên khớp đầu tiên). */
export function buildTicketEntries(
  list: RegistrationDto[],
  matches: (reg: RegistrationDto) => boolean = () => true
): TicketEntry[] {
  const byGroup = new Map<string, RegistrationDto[]>();
  for (const reg of list) {
    if (reg.groupId) byGroup.set(reg.groupId, [...(byGroup.get(reg.groupId) ?? []), reg]);
  }
  const added = new Set<string>();
  const entries: TicketEntry[] = [];
  for (const reg of list) {
    if (!matches(reg)) continue;
    const members = reg.groupId ? byGroup.get(reg.groupId) ?? [] : [];
    if (!reg.groupId || members.length < 2) {
      entries.push({ kind: "single", key: reg.id, reg });
    } else if (!added.has(reg.groupId)) {
      added.add(reg.groupId);
      entries.push({
        kind: "group",
        key: `group-${reg.groupId}`,
        members,
        matches: members.filter(matches),
      });
    }
  }
  return entries;
}

/** Giá chốt lúc đăng ký, nếu thiếu thì giá cự ly; null = chưa có giá (khác vé miễn phí 0đ). */
export function ticketPrice(reg: Pick<RegistrationDto, "price" | "distancePrice">): number | null {
  if (typeof reg.price === "number" && Number.isFinite(reg.price)) return reg.price;
  if (typeof reg.distancePrice === "number" && Number.isFinite(reg.distancePrice)) return reg.distancePrice;
  return null;
}

/** Tổng tiền cả nhóm; null nếu có vé chưa biết giá. */
export function groupTotalPrice(members: RegistrationDto[]): number | null {
  let total = 0;
  for (const m of members) {
    const price = ticketPrice(m);
    if (price == null) return null;
    total += price;
  }
  return total;
}

/** Đã hết hạn giữ chỗ; không có hạn giữ chỗ = chưa hết. */
export function isHoldExpired(reg: Pick<RegistrationDto, "slotHeldUntilUtc">, now = Date.now()): boolean {
  return Boolean(reg.slotHeldUntilUtc) && new Date(reg.slotHeldUntilUtc as string).getTime() <= now;
}

/** Việc chủ tài khoản cần làm cho vé này; null = không có. Thanh toán và hoàn tiền hiện riêng ở cấp nhóm. */
export function memberActionNeeded(reg: RegistrationDto): string | null {
  if (reg.eventCancelled) return null;
  if (reg.status === "rejected") return "Hồ sơ bị từ chối";
  const prize = reg.prize;
  if (prize?.status === "notified" && prize.canSubmitBankAccount && !prize.bankAccountNumber) {
    return "Cần nhập TK nhận thưởng";
  }
  if (prize?.status === "paid" && prize.canConfirmReceived) return "Cần xác nhận tiền thưởng";
  return null;
}

/** Bỏ dấu tiếng Việt + chữ thường để tìm «nguyen» ra «Nguyễn». */
function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

/** Tìm theo tên hoặc số BIB. */
export function searchMembers(members: RegistrationDto[], query: string): RegistrationDto[] {
  const q = fold(query.trim());
  if (!q) return members;
  return members.filter((m) => fold(m.fullName || "").includes(q) || fold(m.bibNumber || "").includes(q));
}
