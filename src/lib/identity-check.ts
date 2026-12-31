import type { CheckInPreview } from "@/api/check-in";

/** Dòng trạng thái ở khung đối chiếu, cho nhân sự biết có cần xem kỹ ảnh giấy tờ không. */
export type IdentityCheck = {
  tone: "match" | "warning" | "look";
  text: string;
  /** Chữ trên nút xem ảnh; null = không có ảnh để xem. */
  photoLabel: string | null;
};

const FIELD_LABELS: Record<string, string> = {
  fullName: "Họ tên",
  dateOfBirth: "Ngày sinh",
  gender: "Giới tính",
  idNumber: "Số CCCD",
};

export function identityCheck(
  preview: Pick<
    CheckInPreview,
    | "fromCache"
    | "hasIdentityPhoto"
    | "identityDocumentType"
    | "isGuardianDocument"
    | "identityQrRead"
    | "identityMismatches"
  >
): IdentityCheck {
  if (preview.fromCache) {
    return {
      tone: "warning",
      text: "Đang mất mạng nên không xem được ảnh giấy tờ, hãy xem giấy tờ thật",
      photoLabel: null,
    };
  }
  if (!preview.hasIdentityPhoto) {
    return { tone: "warning", text: "Chưa có ảnh giấy tờ, hãy xem giấy tờ thật", photoLabel: null };
  }

  const passport = preview.identityDocumentType === "passport";
  const document = passport ? "hộ chiếu" : "CCCD";
  const photoLabel = `Xem ảnh ${document}`;
  if (preview.isGuardianDocument) {
    return {
      tone: "look",
      text: "Ảnh là giấy tờ của người giám hộ, hãy đối chiếu với người đi cùng",
      photoLabel,
    };
  }
  if (passport || !preview.identityQrRead) {
    return { tone: "look", text: `Hãy xem ảnh ${document} để đối chiếu`, photoLabel };
  }

  const different = (preview.identityMismatches ?? []).map((field) => FIELD_LABELS[field] ?? field);
  if (different.length === 0) {
    return { tone: "match", text: "Thông tin khớp với ảnh CCCD", photoLabel };
  }
  const [first, ...rest] = different;
  // «Họ tên, ngày sinh khác…»: chỉ viết hoa ô đầu, giữ nguyên chữ CCCD.
  const names = [first, ...rest.map((name) => name.charAt(0).toLowerCase() + name.slice(1))].join(", ");
  return { tone: "warning", text: `${names} khác với ảnh CCCD`, photoLabel };
}

/** Ngày sinh và giới tính trên vé: «01/01/2000 · Nam». */
export function birthAndGender(dateOfBirth?: string | null, gender?: string | null): string {
  const birth = dateOfBirth?.slice(0, 10).split("-").reverse().join("/");
  const key = (gender ?? "").trim().normalize("NFC").toLowerCase();
  const label = ["male", "nam"].includes(key) ? "Nam" : ["female", "nữ", "nu"].includes(key) ? "Nữ" : gender?.trim();
  return [birth, label].filter(Boolean).join(" · ");
}
