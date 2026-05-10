import type { ClinicOwnerDraftMap } from "../types/clinic";

const KEY = "clinic_owner_drafts_v1";

export function loadClinicOwnerDrafts(): ClinicOwnerDraftMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as ClinicOwnerDraftMap;
  } catch {
    return {};
  }
}

export function saveClinicOwnerDrafts(data: ClinicOwnerDraftMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Ignore local storage write errors to keep UI stable.
  }
}
