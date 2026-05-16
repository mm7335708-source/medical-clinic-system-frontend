import { unwrapApiResponse } from "./apiResponse";

type UnknownRecord = Record<string, unknown>;

export type PagedResult<T> = {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
};

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function normalizePagedResult<T>(payload: unknown): PagedResult<T> {
  const unwrapped = unwrapApiResponse<unknown>(payload);
  const raw = isObject(unwrapped) ? unwrapped : {};

  const itemsRaw = raw.items ?? raw.Items;
  const items = Array.isArray(itemsRaw) ? (itemsRaw as T[]) : [];

  const totalCount = toNumber(raw.totalCount ?? raw.TotalCount, items.length);
  const pageNumber = toNumber(raw.pageNumber ?? raw.PageNumber, 1);
  const pageSize = toNumber(raw.pageSize ?? raw.PageSize, items.length || 1);
  const totalPages =
    toNumber(raw.totalPages ?? raw.TotalPages, 0) || Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize)));

  return {
    items,
    totalCount,
    pageNumber,
    pageSize,
    totalPages,
  };
}

