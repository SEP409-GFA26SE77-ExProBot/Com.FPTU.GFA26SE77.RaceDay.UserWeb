import api from "@/config/axios";
import type {
  MyPhotoDisputesPagedDto,
  PagedPhotosDto,
  PhotoDetailDto,
  PhotoDisputeDto,
  PublicPhotoShareDto,
} from "@/dto/photo.dto";
import { resolveStoredFileUrl } from "@/lib/media-url";

const PHOTO_API = "api/v1/photo";

function withResolvedUrl<T extends { url: string }>(item: T): T {
  if (!item?.url) return item;
  return { ...item, url: resolveStoredFileUrl(item.url) };
}

function normalizePaged(raw: PagedPhotosDto | null | undefined): PagedPhotosDto {
  const items = Array.isArray(raw?.items) ? raw!.items.map(withResolvedUrl) : [];
  return {
    items,
    page: raw?.page ?? 1,
    pageSize: raw?.pageSize ?? 50,
    total: raw?.total ?? items.length,
  };
}

export async function getPublicPhotoEventIds(): Promise<string[]> {
  const raw = await api.get(`${PHOTO_API}/public/event-ids`);
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

export async function getPublicPhotoShare(
  photoId: string
): Promise<PublicPhotoShareDto> {
  const raw = (await api.get(
    `${PHOTO_API}/public/photos/${photoId}`
  )) as PublicPhotoShareDto;
  return withResolvedUrl(raw);
}

// ─── Authenticated (runner) ────────────────────────────

/** Search ảnh đã index theo event + 1 BIB hoặc nhiều BIB nhóm (Matched / ManualCorrected). Không gọi OCR. */
export async function searchPhotos(params: {
  eventId: string;
  bib?: string;
  bibs?: string[];
  page?: number;
  pageSize?: number;
}): Promise<PagedPhotosDto> {
  const q = new URLSearchParams({
    eventId: params.eventId,
  });
  const list = (params.bibs ?? [])
    .map((b) => b.trim().toUpperCase())
    .filter(Boolean);
  if (list.length > 1) {
    q.set("bibs", list.join(","));
  } else {
    const single = (list[0] ?? params.bib ?? "").trim();
    if (single) q.set("bib", single);
  }
  if (params.page != null) q.set("page", String(params.page));
  if (params.pageSize != null) q.set("pageSize", String(params.pageSize));
  const raw = await api.get<PagedPhotosDto, PagedPhotosDto>(`${PHOTO_API}/photos?${q.toString()}`);
  return normalizePaged(raw);
}

export async function getPhotoDetail(photoId: string): Promise<PhotoDetailDto> {
  const raw = (await api.get(
    `${PHOTO_API}/photos/${photoId}`
  )) as PhotoDetailDto;
  return withResolvedUrl(raw);
}

/** Runner báo sai BIB (kind "wrong-tag") hoặc yêu cầu gỡ ảnh ("removal") → RunnerReported */
export async function createPhotoDispute(
  photoId: string,
  reason: string,
  kind: "wrong-tag" | "removal" = "wrong-tag"
): Promise<PhotoDisputeDto> {
  return api.post(`${PHOTO_API}/photos/${photoId}/disputes`, {
    reason: reason.trim(),
    kind,
  });
}

export async function listMyPhotoDisputes(): Promise<PhotoDisputeDto[]> {
  const raw = await api.get(`${PHOTO_API}/me/disputes`);
  return Array.isArray(raw) ? raw : [];
}

export async function listMyPhotoDisputesPaged(params: {
  status?: string | null;
  kind?: string | null;
  page?: number;
  pageSize?: number;
} = {}): Promise<MyPhotoDisputesPagedDto> {
  const q = new URLSearchParams();
  if (params.status) q.set("status", params.status);
  if (params.kind) q.set("kind", params.kind);
  q.set("page", String(params.page ?? 1));
  q.set("pageSize", String(params.pageSize ?? 10));
  const raw = (await api.get(
    `${PHOTO_API}/me/disputes/paged?${q.toString()}`,
  )) as MyPhotoDisputesPagedDto;
  const items = Array.isArray(raw?.items)
    ? raw.items.map((item) => ({
        ...item,
        photoUrl: item.photoUrl ? resolveStoredFileUrl(item.photoUrl) : null,
      }))
    : [];
  return {
    items,
    page: raw?.page ?? 1,
    pageSize: raw?.pageSize ?? 10,
    totalCount: raw?.totalCount ?? items.length,
    openCount: raw?.openCount ?? 0,
  };
}
