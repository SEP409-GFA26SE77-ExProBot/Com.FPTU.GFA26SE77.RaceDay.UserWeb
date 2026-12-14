"use client";

import { forwardRef } from "react";

export const BIB_NAME_MAX_LENGTH = 40;

/** Tên hiển thị trên BIB: tên VĐV tự đặt, nếu trống thì dùng họ tên. Viết hoa, gộp khoảng trắng. */
export function resolveBibDisplayName(
  bibName?: string | null,
  fullName?: string | null,
): string {
  const raw = (bibName?.trim() || fullName?.trim() || "").replace(/\s+/g, " ");
  return raw.slice(0, BIB_NAME_MAX_LENGTH).toLocaleUpperCase("vi-VN");
}

/** Cỡ chữ tên (đơn vị viewBox) giảm dần theo độ dài để vừa ngang BIB. */
export function bibNameFontSize(name: string): number {
  const n = name.length;
  if (n <= 10) return 46;
  if (n <= 16) return 38;
  if (n <= 24) return 30;
  if (n <= 32) return 24;
  return 20;
}

type BibPreviewProps = {
  bibNumber: string;
  bibName?: string | null;
  fullName?: string | null;
  eventName?: string | null;
  distanceLabel?: string | null;
  className?: string;
};

const W = 600;
const H = 380;
const PIN_R = 9;
const TITLE_MAX = 36;

/**
 * Hình tượng trưng BIB (SVG): dải màu trên có tên giải, số BIB lớn ở giữa,
 * tên trên BIB bên dưới, dải cự ly ở đáy, 4 lỗ ghim ở góc.
 */
const BibPreview = forwardRef<SVGSVGElement, BibPreviewProps>(function BibPreview(
  { bibNumber, bibName, fullName, eventName, distanceLabel, className },
  ref,
) {
  const name = resolveBibDisplayName(bibName, fullName);
  const nameSize = bibNameFontSize(name);
  const numberSize = bibNumber.length <= 4 ? 150 : bibNumber.length <= 6 ? 120 : 92;
  const fullTitle = (eventName?.trim() || "RaceDay").toLocaleUpperCase("vi-VN");
  const title =
    fullTitle.length > TITLE_MAX ? `${fullTitle.slice(0, TITLE_MAX - 1).trimEnd()}…` : fullTitle;
  const titleSize = title.length <= 24 ? 24 : 19;
  const label = `BIB ${bibNumber}${name ? ` – ${name}` : ""}`;

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={label}
      className={className}
    >
      <defs>
        <linearGradient id="bib-band" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
        <clipPath id="bib-card">
          <rect x="0" y="0" width={W} height={H} rx="22" />
        </clipPath>
      </defs>

      <g clipPath="url(#bib-card)">
        <rect x="0" y="0" width={W} height={H} fill="#ffffff" />
        <rect x="0" y="0" width={W} height="78" fill="url(#bib-band)" />
        <rect x="0" y={H - 56} width={W} height="56" fill="#111827" />
      </g>
      <rect
        x="1"
        y="1"
        width={W - 2}
        height={H - 2}
        rx="21"
        fill="none"
        stroke="#e5e7eb"
        strokeWidth="2"
      />

      {/* Lỗ ghim */}
      {[
        [30, 30],
        [W - 30, 30],
        [30, H - 28],
        [W - 30, H - 28],
      ].map(([cx, cy]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={PIN_R}
          fill="#f3f4f6"
          stroke="#9ca3af"
          strokeWidth="2"
        />
      ))}

      <text
        x={W / 2}
        y="50"
        textAnchor="middle"
        fill="#ffffff"
        fontSize={titleSize}
        fontWeight="800"
        letterSpacing={title.length <= 24 ? 2 : 1}
        fontFamily="inherit"
      >
        <title>{fullTitle}</title>
        {title}
      </text>

      <text
        x={W / 2}
        y={name ? 222 : 248}
        textAnchor="middle"
        fill="#111827"
        fontSize={numberSize}
        fontWeight="900"
        fontFamily="inherit"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {bibNumber}
      </text>

      {name ? (
        <text
          x={W / 2}
          y="300"
          textAnchor="middle"
          fill="#ea580c"
          fontSize={nameSize}
          fontWeight="800"
          letterSpacing="1"
          fontFamily="inherit"
        >
          {name}
        </text>
      ) : null}

      <text
        x={W / 2}
        y={H - 21}
        textAnchor="middle"
        fill="#ffffff"
        fontSize="22"
        fontWeight="700"
        letterSpacing="3"
        fontFamily="inherit"
      >
        {(distanceLabel?.trim() || "").toLocaleUpperCase("vi-VN")}
      </text>
    </svg>
  );
});

export default BibPreview;
