import api from "@/config/axios";

/**
 * Tải blob ảnh qua BE proxy (`/photos/{id}/download`) — tránh CORS R2 trên trình duyệt.
 */
export async function fetchPhotoBlob(photoId: string): Promise<Blob> {
  if (!photoId) throw new Error("Thiếu photoId.");

  const blob = (await api.get(`api/v1/photo/photos/${photoId}/download`, {
    responseType: "blob",
    timeout: 120_000,
  })) as Blob;

  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error("Không nhận được file ảnh.");
  }

  // BE trả lỗi JSON nhưng axios blob → detect content-type
  if (blob.type.includes("application/json") || blob.type.includes("text/")) {
    const text = await blob.text();
    let msg = "Tải ảnh thất bại.";
    try {
      const parsed = JSON.parse(text) as {
        error?: string;
        message?: string;
        title?: string;
      };
      msg = parsed.error || parsed.message || parsed.title || msg;
    } catch {
      if (text.trim()) msg = text.slice(0, 200);
    }
    throw new Error(msg);
  }

  return blob;
}

/**
 * Tải ảnh đơn về máy qua BE proxy (`/photos/{id}/download`).
 */
export async function downloadPhotoById(
  photoId: string,
  fallbackFileName = "raceday-photo.jpg"
): Promise<void> {
  const blob = await fetchPhotoBlob(photoId);
  triggerBrowserDownload(blob, fallbackFileName);
}

function triggerBrowserDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoreZip(entries: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, data);
    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  let centralSize = 0;
  for (const p of centralParts) centralSize += p.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const out: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(endRecord),
  ];
  return new Blob(out, { type: "application/zip" });
}

/**
 * Tải nhiều ảnh và đóng gói thành 1 file `.zip` (không nén thêm do JPEG/WebP đã nén).
 */
export async function downloadPhotosAsZip(
  items: { id: string; fileName: string }[],
  zipFileName = "raceday-photos.zip",
  onProgress?: (done: number, total: number) => void
): Promise<{ downloaded: number; failed: number }> {
  const entries: { name: string; data: Uint8Array }[] = [];
  const usedNames = new Set<string>();
  let done = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const blob = await fetchPhotoBlob(item.id);
      const buf = new Uint8Array(await blob.arrayBuffer());
      let name = item.fileName;
      if (usedNames.has(name)) {
        const dot = name.lastIndexOf(".");
        const base = dot > 0 ? name.slice(0, dot) : name;
        const ext = dot > 0 ? name.slice(dot) : ".jpg";
        name = `${base}-${item.id.slice(0, 6)}${ext}`;
      }
      usedNames.add(name);
      entries.push({ name, data: buf });
    } catch {
      failed += 1;
    } finally {
      done += 1;
      onProgress?.(done, items.length);
    }
  }

  if (!entries.length) {
    throw new Error("Không tải được ảnh nào để tạo file ZIP.");
  }

  const zipBlob = buildStoreZip(entries);
  triggerBrowserDownload(zipBlob, zipFileName);
  return { downloaded: entries.length, failed };
}
