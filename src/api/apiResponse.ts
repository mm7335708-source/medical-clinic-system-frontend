type UnknownRecord = Record<string, unknown>;

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

export function unwrapApiResponse<T>(payload: unknown): T {
  if (!isObject(payload)) return payload as T;

  const hasSuccess = typeof payload.success === "boolean" || typeof payload.Success === "boolean";
  const hasDataKey = "data" in payload || "Data" in payload;
  if (hasSuccess && hasDataKey) {
    return (payload.data ?? payload.Data) as T;
  }

  return payload as T;
}

