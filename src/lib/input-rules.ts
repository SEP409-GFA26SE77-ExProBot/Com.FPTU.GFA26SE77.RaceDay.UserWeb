/**
 * Mirror BE `RaceDay.Shared.Application.Validation.InputRules`
 * + message từ `InputValidationExtensions`.
 */

export const MIN_RUNNER_AGE_YEARS = 5;
export const MAX_PERSON_AGE_YEARS = 100;
export const MIN_HEIGHT_CM = 100;
export const MAX_HEIGHT_CM = 250;
export const MIN_WEIGHT_KG = 25;
export const MAX_WEIGHT_KG = 250;

/** VN mobile: 03/05/07/08/09 + 8 digits, hoặc +84… */
const VN_MOBILE = /^(0|\+84)(3|5|7|8|9)\d{8}$/;
/** CCCD / thẻ Căn cước: đúng 12 chữ số. Không nhận CMND 9 số. */
const CITIZEN_ID = /^\d{12}$/;
/** Hộ chiếu: 6–12 chữ và số (VD: B1234567); một số nước chỉ có số. */
const PASSPORT = /^[A-Z0-9]{6,12}$/;
/** ABO ± Rh */
const BLOOD_TYPE = /^(A|B|AB|O)([+-])?$/i;

export const MSG = {
  phone: "Số điện thoại không hợp lệ.",
  dateOfBirth: "Ngày sinh không hợp lệ.",
  idNumber:
    "Số CCCD phải gồm 12 chữ số, hộ chiếu gồm 6–12 chữ và số (VD: B1234567). Không nhận CMND.",
  citizenIdNumber: "Số CCCD phải gồm 12 chữ số.",
  passportNumber: "Số hộ chiếu gồm 6–12 chữ và số (VD: B1234567).",
  idNumberRequired: "Vui lòng nhập số CCCD / hộ chiếu.",
  bloodType: "Nhóm máu không hợp lệ (VD: O, A, B, AB hoặc O+/A-/…).",
  bloodTypeRequired: "Vui lòng chọn nhóm máu.",
  gender: "Giới tính không hợp lệ (Male/Female/Other hoặc Nam/Nữ).",
  height: `Chiều cao phải từ ${MIN_HEIGHT_CM}–${MAX_HEIGHT_CM} cm.`,
  weight: `Cân nặng phải từ ${MIN_WEIGHT_KG}–${MAX_WEIGHT_KG} kg.`,
  liability: "Cần chấp nhận điều khoản trách nhiệm.",
  paymentTerms: "Cần chấp nhận điều khoản thanh toán.",
  emergencyRelation: "Vui lòng chọn mối quan hệ.",
  emergencyPhoneSame:
    "SĐT liên hệ khẩn cấp không được trùng số điện thoại của người tham gia.",
} as const;

/** So khớp SĐT VN kể cả dạng 0… / +84… */
export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhone(a).replace(/^\+84/, "0");
  const nb = normalizePhone(b).replace(/^\+84/, "0");
  return Boolean(na) && na === nb;
}

export function normalizePhone(phone: string): string {
  return phone.trim().replace(/[\s.\-()]/g, "");
}

export function isValidVietnamPhone(phone: string): boolean {
  const n = normalizePhone(phone);
  return n.length > 0 && VN_MOBILE.test(n);
}

export function isValidOptionalVietnamPhone(phone: string): boolean {
  return !phone.trim() || isValidVietnamPhone(phone);
}

/** `yyyy-mm-dd` từ input type=date */
export function isValidDateOfBirth(isoDate: string, today = new Date()): boolean {
  if (!isoDate.trim()) return true;
  const parts = isoDate.trim().split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return false;
  const [y, m, d] = parts;
  const dob = new Date(y, m - 1, d);
  if (
    dob.getFullYear() !== y ||
    dob.getMonth() !== m - 1 ||
    dob.getDate() !== d
  ) {
    return false;
  }

  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  if (dob > startOfToday) return false;

  const oldest = new Date(startOfToday);
  oldest.setFullYear(oldest.getFullYear() - MAX_PERSON_AGE_YEARS);
  const youngest = new Date(startOfToday);
  youngest.setFullYear(youngest.getFullYear() - MIN_RUNNER_AGE_YEARS);

  return dob >= oldest && dob <= youngest;
}

export function isCitizenIdNumber(idNumber: string): boolean {
  return CITIZEN_ID.test(idNumber.trim());
}

/** Chuỗi đúng 12 chữ số là số CCCD, không phải hộ chiếu. */
export function isPassportNumber(idNumber: string): boolean {
  return PASSPORT.test(idNumber.trim().toUpperCase()) && !isCitizenIdNumber(idNumber);
}

/**
 * Chưa biết loại giấy tờ: hộ chiếu phải có ít nhất một chữ cái,
 * vì chuỗi 9 số không phân biệt được với CMND.
 */
export function isValidOptionalIdNumber(idNumber: string): boolean {
  return (
    !idNumber.trim() ||
    isCitizenIdNumber(idNumber) ||
    (isPassportNumber(idNumber) && /[a-z]/i.test(idNumber))
  );
}

export function isValidRequiredIdNumber(idNumber: string): boolean {
  return Boolean(idNumber.trim()) && isValidOptionalIdNumber(idNumber);
}

export function isValidOptionalBloodType(bloodType: string): boolean {
  const t = bloodType.trim();
  return !t || BLOOD_TYPE.test(t);
}

export function isValidOptionalGender(gender: string): boolean {
  if (!gender.trim()) return true;
  const g = gender.trim().toLowerCase();
  return (
    g === "male" ||
    g === "female" ||
    g === "other" ||
    g === "nam" ||
    g === "nữ" ||
    g === "nu"
  );
}

export function isValidOptionalHeightCm(raw: string): boolean {
  if (!raw.trim()) return true;
  const n = Number(raw);
  return Number.isFinite(n) && n >= MIN_HEIGHT_CM && n <= MAX_HEIGHT_CM;
}

export function isValidOptionalWeightKg(raw: string): boolean {
  if (!raw.trim()) return true;
  const n = Number(raw);
  return Number.isFinite(n) && n >= MIN_WEIGHT_KG && n <= MAX_WEIGHT_KG;
}

export function isValidEmail(email: string): boolean {
  const t = email.trim();
  // Gần FluentValidation EmailAddress + max 100
  return t.length > 0 && t.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
}
