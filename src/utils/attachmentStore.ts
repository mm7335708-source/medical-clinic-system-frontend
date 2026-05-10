import type { AttachmentItem } from "../types/attachment";

type AttachmentEntity = "patient" | "visit";

type AttachmentStore = {
  patient: Record<string, AttachmentItem[]>;
  visit: Record<string, AttachmentItem[]>;
};

const STORAGE_KEY = "madar.attachments.v1";

function emptyStore(): AttachmentStore {
  return {
    patient: {},
    visit: {},
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeAttachment(value: unknown): AttachmentItem | null {
  if (!isObject(value)) return null;
  const id = typeof value.id === "string" ? value.id : "";
  const fileName = typeof value.fileName === "string" ? value.fileName : "";
  const fileType = value.fileType === "pdf" || value.fileType === "image" || value.fileType === "doc" || value.fileType === "other" ? value.fileType : "other";
  const fileSize = typeof value.fileSize === "string" ? value.fileSize : "—";
  const uploadedAt = typeof value.uploadedAt === "string" ? value.uploadedAt : "";
  if (!id || !fileName || !uploadedAt) return null;
  return {
    id,
    fileName,
    fileType,
    fileSize,
    uploadedAt,
    uploadedBy: typeof value.uploadedBy === "string" ? value.uploadedBy : undefined,
    description: typeof value.description === "string" ? value.description : undefined,
    source: value.source === "api" ? "api" : "demo",
  };
}

function normalizeEntityMap(value: unknown): Record<string, AttachmentItem[]> {
  if (!isObject(value)) return {};
  const entries = Object.entries(value);
  const result: Record<string, AttachmentItem[]> = {};
  for (const [key, row] of entries) {
    if (!Array.isArray(row)) continue;
    result[key] = row.map(normalizeAttachment).filter((item): item is AttachmentItem => item !== null);
  }
  return result;
}

function loadStore(): AttachmentStore {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as unknown;
    if (!isObject(parsed)) return emptyStore();
    return {
      patient: normalizeEntityMap(parsed.patient),
      visit: normalizeEntityMap(parsed.visit),
    };
  } catch {
    return emptyStore();
  }
}

function saveStore(store: AttachmentStore): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function getEntityAttachments(entity: AttachmentEntity, entityId: string): AttachmentItem[] {
  const id = entityId.trim();
  if (!id) return [];
  const store = loadStore();
  return store[entity][id] ?? [];
}

export function setEntityAttachments(entity: AttachmentEntity, entityId: string, items: AttachmentItem[]): void {
  const id = entityId.trim();
  if (!id) return;
  const store = loadStore();
  if (items.length === 0) {
    delete store[entity][id];
  } else {
    store[entity][id] = items;
  }
  saveStore(store);
}

export function removeEntityAttachments(entity: AttachmentEntity, entityId: string): void {
  const id = entityId.trim();
  if (!id) return;
  const store = loadStore();
  delete store[entity][id];
  saveStore(store);
}

