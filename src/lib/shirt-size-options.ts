/** Các size có sẵn để BTC bật / tắt. */
export const PRESET_SHIRT_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];

/** Size dùng khi giải chưa cấu hình (giống form đăng ký trước đây). */
export const DEFAULT_SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

/** Khớp giới hạn của API. */
export const SHIRT_SIZE_MAX_LENGTH = 20;
export const SHIRT_SIZE_MAX_COUNT = 20;

const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

/** Size có sẵn đứng trước theo thứ tự nhỏ đến lớn, size BTC tự nhập theo sau. */
export function sortShirtSizes(sizes: string[]): string[] {
  return [
    ...PRESET_SHIRT_SIZES.filter((size) => sizes.includes(size)),
    ...sizes.filter((size) => !PRESET_SHIRT_SIZES.includes(size)),
  ];
}

/** Thêm một size BTC tự nhập; gõ trùng size có sẵn thì bật size đó. */
export function addShirtSize(sizes: string[], input: string): { sizes: string[]; error?: string } {
  const typed = input.trim().replace(/\s+/g, " ");
  // "xxxl" → "XXXL"; tên có dấu cách hoặc dấu tiếng Việt (ví dụ "Trẻ em M") giữ nguyên.
  const label = /^[a-z0-9]+$/i.test(typed) ? typed.toUpperCase() : typed;
  if (!label) return { sizes, error: "Vui lòng nhập tên size." };
  if (label.length > SHIRT_SIZE_MAX_LENGTH) {
    return { sizes, error: `Tên size tối đa ${SHIRT_SIZE_MAX_LENGTH} ký tự.` };
  }
  if (sizes.some((size) => same(size, label))) return { sizes, error: `Size ${label} đã có.` };
  if (sizes.length >= SHIRT_SIZE_MAX_COUNT) {
    return { sizes, error: `Chỉ chọn tối đa ${SHIRT_SIZE_MAX_COUNT} size.` };
  }
  const preset = PRESET_SHIRT_SIZES.find((size) => same(size, label));
  return { sizes: sortShirtSizes([...sizes, preset ?? label]) };
}
