import {
  genderToFormValue,
  profileDobToDateInput,
  type IdentityCardFields,
  type IdentityDocumentType,
} from "@/dto/auth.dto";
import {
  isCitizenIdNumber,
  isPassportNumber,
  isValidOptionalIdNumber,
  MSG,
} from "@/lib/input-rules";

/** Đủ nét để đọc mã QR khi thẻ chiếm khoảng 80% bề ngang ảnh, vẫn nhẹ khi tải bằng mạng di động. */
export const IDENTITY_PHOTO_MAX_EDGE = 2000;
/** Dưới tuổi này mà chưa có giấy tờ thì dùng giấy tờ của người giám hộ. */
export const GUARDIAN_DOCUMENT_UNDER_AGE = 14;
export const PHOTO_UNREADABLE_MESSAGE =
  "Trình duyệt không mở được ảnh này. Hãy chọn ảnh JPG hoặc PNG.";

export function identityDocumentLabel(type?: IdentityDocumentType | null): string {
  return type === "passport" ? "hộ chiếu" : "CCCD";
}

// ── Điền và sửa hồ sơ theo CCCD ──────────────────────────────────────────────

/** Bốn ô của form hồ sơ mà mã QR trên CCCD điền được. */
export type IdentityFormValues = {
  fullName: string;
  idNumber: string;
  dateOfBirth: string;
  gender: string;
};
export type IdentityFormField = keyof IdentityFormValues;

const sameText = (a: string, b: string) => {
  const clean = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
  return clean(a) === clean(b);
};

/**
 * Ô trống thì điền, ô khác CCCD thì sửa, ô giống thì giữ nguyên cách viết của VĐV.
 * `corrected` là các ô đã có giá trị và bị sửa, để ghi «Đã sửa theo CCCD» dưới ô.
 */
export function applyCardFields(
  form: IdentityFormValues,
  card: IdentityCardFields
): { values: Partial<IdentityFormValues>; corrected: IdentityFormField[] } {
  const fromCard: IdentityFormValues = {
    fullName: card.fullName?.normalize("NFC").trim() ?? "",
    idNumber: card.idNumber?.trim() ?? "",
    dateOfBirth: profileDobToDateInput(card.dateOfBirth),
    gender: genderToFormValue(card.gender),
  };
  const values: Partial<IdentityFormValues> = {};
  const corrected: IdentityFormField[] = [];
  for (const field of Object.keys(fromCard) as IdentityFormField[]) {
    const next = fromCard[field];
    if (!next || sameText(form[field], next)) continue;
    values[field] = next;
    if (form[field].trim()) corrected.push(field);
  }
  return { values, corrected };
}

/** Số giấy tờ có đúng dạng của loại giấy tờ trong ảnh không; chưa có ảnh thì áp dụng luật chung. */
export function identityNumberProblem(
  idNumber: string,
  documentType?: IdentityDocumentType | null
): string | null {
  if (!idNumber.trim()) return null;
  if (documentType === "cccd") return isCitizenIdNumber(idNumber) ? null : MSG.citizenIdNumber;
  if (documentType === "passport") return isPassportNumber(idNumber) ? null : MSG.passportNumber;
  return isValidOptionalIdNumber(idNumber) ? null : MSG.idNumber;
}

/** `dateOfBirth`: yyyy-mm-dd từ ô ngày sinh. */
export function canUseGuardianDocument(dateOfBirth: string, today = new Date()): boolean {
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  if (!year || !month || !day) return false;
  const birthday = new Date(year + GUARDIAN_DOCUMENT_UNDER_AGE, month - 1, day);
  return birthday > new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

// ── Chuẩn bị ảnh trước khi tải ───────────────────────────────────────────────

export function fitWithin(width: number, height: number, maxEdge = IDENTITY_PHOTO_MAX_EDGE) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      /* Safari chỉ mở được HEIC bằng thẻ ảnh */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Vẽ lại ảnh thành JPEG: thu nhỏ, đổi HEIC của iPhone và bỏ vị trí GPS trước khi ảnh rời máy. */
export async function prepareIdentityPhoto(file: Blob): Promise<Blob> {
  const decoded = await decode(file).catch(() => null);
  if (!decoded?.width || !decoded.height) throw new Error(PHOTO_UNREADABLE_MESSAGE);
  const size = fitWithin(decoded.width, decoded.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(PHOTO_UNREADABLE_MESSAGE);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(decoded.source, 0, 0, size.width, size.height);
  if ("close" in decoded.source) decoded.source.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error(PHOTO_UNREADABLE_MESSAGE);
  return blob;
}
