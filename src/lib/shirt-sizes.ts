export type ShirtSize = {
  size: string;
  chestWidth: number;
  shirtLength: number;
  sleeveLength: number;
};

// Each supplied unisex measurement spans 1 cm either side of its midpoint.
export const unisexSizes: ShirtSize[] = [
  { size: "S", chestWidth: 49, shirtLength: 66, sleeveLength: 19 },
  { size: "M", chestWidth: 51, shirtLength: 68, sleeveLength: 20 },
  { size: "L", chestWidth: 53, shirtLength: 71, sleeveLength: 21 },
  { size: "XL", chestWidth: 56, shirtLength: 73, sleeveLength: 22 },
  { size: "XXL", chestWidth: 59, shirtLength: 75, sleeveLength: 23 },
];

export function unisexRange(size: string, field: keyof Omit<ShirtSize, "size">) {
  const preset = unisexSizes.find((item) => item.size === size.trim().toUpperCase());
  return preset ? { min: preset[field] - 1, max: preset[field] + 1 } : { min: 1, max: 200 };
}
