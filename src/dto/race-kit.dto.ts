export type Design = {
  name: string;
  description: string | null;
  /** Mẫu áo: một ảnh chứa cả mặt trước và mặt sau. */
  imageUrl: string | null;
};

export type RaceKit = {
  shirt: (Design & {
    /** Ảnh bảng size do BTC tự thiết kế. */
    sizeChartImageUrl: string | null;
  }) | null;
  bib: Design | null;
};

export type RaceKitImageKind = "shirt" | "size-chart" | "bib";

export type PresignedUpload = {
  uploadUrl: string;
  fileUrl: string;
  key: string;
  contentType: string;
  expiresAtUtc: string;
};
