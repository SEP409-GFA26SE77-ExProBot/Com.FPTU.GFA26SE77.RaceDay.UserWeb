import api from "@/config/axios";
import type { StoredUpload } from "@/api/organizer";
import type { PrizeEvidenceLinks } from "@/dto/prize.dto";
import {
  fileError, imageId, imageTypes, isPublicImage, signedImage, isUploadPath, maxFiles,
  type EvidenceTarget, type RefreshEvidence,
} from "@/lib/prize-evidence";

export async function uploadPrizeEvidence(target: EvidenceTarget, file: File, signal: AbortSignal) {
  const form = new FormData();
  form.append("file", file);
  const organizer = target.purpose === "prize-payment";
  if (organizer) form.append("awardId", target.awardId);
  else form.append("registrationId", target.registrationId);

  const stored = await api.post<StoredUpload, StoredUpload>(
    organizer ? "api/v1/event/organizer/uploads" : "api/v1/event/uploads",
    form,
    { params: { purpose: target.purpose }, headers: { "Content-Type": undefined }, signal }
  );
  if (!isUploadPath(stored?.fileUrl)) throw new Error("Invalid upload response");
  return stored.fileUrl;
}

export interface EvidenceFile {
  file: File;
  url?: string;
  uploading?: boolean;
  replace?: boolean;
  error?: string;
}

export async function submitEvidence(
  target: EvidenceTarget,
  files: EvidenceFile[],
  note: string,
  signal: AbortSignal,
  change: (file: File, patch: Partial<EvidenceFile>) => void,
  confirm: (links: string[], note: string, signal: AbortSignal) => Promise<void>
) {
  if ((!files.length && target.purpose !== "prize-dispute") || files.length > maxFiles ||
      note.length > 500 || files.some(({ file, replace }) => replace || fileError(file))) {
    throw new Error("Invalid submission");
  }
  const links: string[] = [];
  for (const item of files) {
    signal.throwIfAborted();
    if (item.url && isUploadPath(item.url)) {
      links.push(item.url);
      continue;
    }
    change(item.file, { uploading: true, error: undefined, url: undefined });
    const url = await uploadPrizeEvidence(target, item.file, signal);
    change(item.file, { uploading: false, url });
    links.push(url);
  }
  signal.throwIfAborted();
  await confirm(links, note.trim(), signal);
}

async function readImage(link: string, signal: AbortSignal) {
  if (!imageId(link)) throw new Error("Invalid evidence link");
  const blob = await api.get<Blob, Blob>(link.slice(1), { responseType: "blob", signal });
  if (!blob.size || !imageTypes.includes(blob.type.split(";")[0].trim())) throw new Error("Invalid image");
  return blob;
}

export async function readPrizeEvidence(
  link: string, group: keyof PrizeEvidenceLinks, refresh: RefreshEvidence, signal: AbortSignal
) {
  if (isPublicImage(link) || signedImage(link)) return link;
  try {
    return await readImage(link, signal);
  } catch (error) {
    if ((error as { response?: { status?: number } })?.response?.status !== 403 || signal.aborted) throw error;
    const fresh = await refresh(signal);
    const replacement = fresh?.[group]?.find((value) => imageId(value) === imageId(link));
    if (!replacement || replacement === link) throw error;
    return readImage(replacement, signal);
  }
}

export async function renewSignedImage(
  link: string, group: keyof PrizeEvidenceLinks, refresh: RefreshEvidence, signal: AbortSignal
) {
  const current = signedImage(link);
  if (!current) return null;
  const fresh = await refresh(signal);
  return fresh?.[group]?.find((value) => {
    const next = signedImage(value);
    return next?.path === current.path && next.expires > Date.now() && value !== link;
  }) ?? null;
}
