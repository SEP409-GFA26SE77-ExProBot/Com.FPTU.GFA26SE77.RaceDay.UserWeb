/**
 * Dữ liệu + rule dùng chung cho form đăng ký VĐV (đơn lẻ `events/[id]/register`
 * và đăng ký nhóm `events/[id]/register-group`). Mirror BE validator.
 */
import {
  isValidDateOfBirth,
  isValidEmail,
  isValidOptionalBloodType,
  isValidOptionalGender,
  isValidOptionalHeightCm,
  isValidOptionalVietnamPhone,
  isValidOptionalWeightKg,
  isValidRequiredIdNumber,
  isValidVietnamPhone,
  phonesMatch,
  MSG,
} from "@/lib/input-rules";

export const MEDICAL_OPTIONS = [
  { code: "cardiovascular", label: "Bệnh lý tim mạch" },
  { code: "respiratory", label: "Bệnh lý hô hấp" },
  { code: "cns", label: "Bệnh lý hệ thần kinh trung ương" },
  { code: "injury", label: "Chấn thương" },
  { code: "thermoregulation", label: "Rối loạn thân nhiệt" },
  { code: "electrolyte", label: "Rối loạn nước điện giải" },
  { code: "consciousness", label: "Rối loạn tri giác" },
  { code: "seizure", label: "Co giật" },
  { code: "pregnancy", label: "Phụ nữ đang mang thai" },
  { code: "none", label: "Không mắc bệnh lý đặc biệt" },
] as const;

export const EMERGENCY_RELATIONS = [
  "Ba/Mẹ",
  "Chồng/Vợ",
  "Anh/Chị/Em",
  "Người thân",
  "Bạn bè",
] as const;

export const BLOOD_OPTIONS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-", "O", "A", "B", "AB"] as const;

export const SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;

export const HEALTH_CERT_MAX_BYTES = 5 * 1024 * 1024;

/** Thông tin 1 VĐV — gộp cá nhân + sức khoẻ + người thân (đăng ký nhóm). */
export interface RunnerFormData {
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  idNumber: string;
  heightCm: string;
  weightKg: string;
  bloodType: string;
  shirtSize: string;
  bibName: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelation: string;
  medicalCodes: string[];
  /** Phiếu khám đã upload (URL lưu trong nháp, không giữ File). */
  healthCertFileName: string;
  healthCertUrl: string;
}

export type RunnerFormErrors = Partial<Record<keyof RunnerFormData | "healthCert", string>>;

export function emptyRunnerForm(): RunnerFormData {
  return {
    fullName: "",
    email: "",
    phone: "",
    gender: "",
    dateOfBirth: "",
    idNumber: "",
    heightCm: "",
    weightKg: "",
    bloodType: "",
    shirtSize: "",
    bibName: "",
    emergencyName: "",
    emergencyPhone: "",
    emergencyRelation: "",
    medicalCodes: [],
    healthCertFileName: "",
    healthCertUrl: "",
  };
}

export function isMedicalNoneOnly(codes: string[]): boolean {
  return codes.length === 1 && codes[0] === "none";
}

/** Chọn/bỏ 1 mục bệnh lý; «Không mắc…» loại trừ các mục khác. */
export function toggleMedicalCode(codes: string[], code: string): string[] {
  if (code === "none") return codes.includes("none") ? [] : ["none"];
  const next = codes.filter((c) => c !== "none");
  return next.includes(code) ? next.filter((c) => c !== code) : [...next, code];
}

export function isAllowedHealthCertFile(file: File): string | null {
  const okType =
    ["application/pdf", "image/jpeg", "image/png", "image/jpg"].includes(file.type) ||
    /\.(pdf|jpe?g|png)$/i.test(file.name);
  if (!okType) return "Chỉ chấp nhận PDF, JPG, PNG.";
  if (file.size > HEALTH_CERT_MAX_BYTES) return "File tối đa 5MB.";
  return null;
}

/** Validate toàn bộ form 1 người (form gộp). Trả map lỗi rỗng khi hợp lệ. */
export function validateRunnerForm(data: RunnerFormData): RunnerFormErrors {
  const e: RunnerFormErrors = {};

  if (!data.fullName.trim()) e.fullName = "Vui lòng nhập họ tên";
  else if (data.fullName.trim().length > 100) e.fullName = "Họ tên tối đa 100 ký tự.";

  if (!data.email.trim()) e.email = "Vui lòng nhập email để nhận vé";
  else if (!isValidEmail(data.email)) e.email = "Email không hợp lệ.";

  if (!data.phone.trim()) e.phone = "Vui lòng nhập số điện thoại";
  else if (!isValidVietnamPhone(data.phone)) e.phone = MSG.phone;

  if (!data.gender) e.gender = "Vui lòng chọn giới tính";
  else if (!isValidOptionalGender(data.gender)) e.gender = MSG.gender;

  if (!data.dateOfBirth) e.dateOfBirth = "Vui lòng nhập ngày sinh";
  else if (!isValidDateOfBirth(data.dateOfBirth)) e.dateOfBirth = MSG.dateOfBirth;

  if (!data.idNumber.trim()) e.idNumber = MSG.idNumberRequired;
  else if (!isValidRequiredIdNumber(data.idNumber)) e.idNumber = MSG.idNumber;

  if (data.bibName.trim().length > 40) e.bibName = "Tên trên BIB tối đa 40 ký tự.";

  if (!isValidOptionalHeightCm(data.heightCm)) e.heightCm = MSG.height;
  if (!isValidOptionalWeightKg(data.weightKg)) e.weightKg = MSG.weight;

  if (!data.bloodType.trim()) e.bloodType = MSG.bloodTypeRequired;
  else if (!isValidOptionalBloodType(data.bloodType)) e.bloodType = MSG.bloodType;

  if (data.medicalCodes.length === 0)
    e.medicalCodes = "Chọn ít nhất một mục bệnh lý (hoặc «Không mắc…»).";
  else if (data.medicalCodes.includes("none") && data.medicalCodes.length > 1)
    e.medicalCodes = "Không thể chọn «Không mắc bệnh lý đặc biệt» cùng các bệnh khác.";

  if (!isMedicalNoneOnly(data.medicalCodes) && data.medicalCodes.length > 0 && !data.healthCertUrl)
    e.healthCert = "Vui lòng đính kèm phiếu khám sức khỏe.";

  if (!data.emergencyName.trim()) e.emergencyName = "Vui lòng nhập người liên hệ khẩn cấp";
  else if (data.emergencyName.trim().length > 100)
    e.emergencyName = "Tên liên hệ khẩn cấp tối đa 100 ký tự.";

  if (!data.emergencyPhone.trim()) e.emergencyPhone = "Vui lòng nhập SĐT khẩn cấp";
  else if (!isValidOptionalVietnamPhone(data.emergencyPhone)) e.emergencyPhone = MSG.phone;
  else if (phonesMatch(data.emergencyPhone, data.phone)) e.emergencyPhone = MSG.emergencyPhoneSame;

  if (!data.emergencyRelation.trim()) e.emergencyRelation = MSG.emergencyRelation;

  return e;
}

/** CCCD so trùng: bỏ khoảng trắng / dấu chấm / gạch nối, viết hoa (khớp BE RunnerIdNumber). */
export function normalizeIdNumber(raw: string): string {
  return raw.replace(/[\s.\-]/g, "").toUpperCase();
}

/** Che CCCD, chỉ giữ 4 số cuối. */
export function maskIdNumber(raw: string): string {
  const n = normalizeIdNumber(raw);
  return n.length <= 4 ? n : `${"•".repeat(n.length - 4)}${n.slice(-4)}`;
}
