import type {
  ChangePasswordRequestDto,
  CreateUserRequestDto,
  ResetPasswordRequestDto,
  RoleResponseDto,
  UpdateUserRequestDto,
  UpdateUserStatusRequestDto,
  UserResponseDto,
  UsersPagedRequest,
  UsersPagedResult,
} from "../types/user";

type UnknownRecord = Record<string, unknown>;

function getApiBaseUrl() {
  if (import.meta.env.DEV) return "";
  const fromEnv = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  return "";
}

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function toBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") return value.trim().toLowerCase() === "true" || value.trim() === "1";
  return false;
}

function toNullableString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const normalized = value.trim();
    return normalized ? normalized : null;
  }
  if (typeof value === "number") return String(value);
  return null;
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function unwrapData<T = unknown>(value: unknown): T | unknown {
  if (!isObject(value)) return value;
  if ("data" in value) return value.data as T;
  if ("Data" in value) return value.Data as T;
  if ("item" in value) return value.item as T;
  if ("Item" in value) return value.Item as T;
  return value;
}

function normalizeUser(value: unknown): UserResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.Id ?? value.id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;

  return {
    Id: String(rawId),
    FullName: String(value.FullName ?? value.fullName ?? ""),
    UserName: String(value.UserName ?? value.userName ?? ""),
    Email: String(value.Email ?? value.email ?? ""),
    PhoneNumber: String(value.PhoneNumber ?? value.phoneNumber ?? ""),
    RoleId: String(value.RoleId ?? value.roleId ?? ""),
    DoctorId: toNullableString(value.DoctorId ?? value.doctorId),
    IsActive: toBool(value.IsActive ?? value.isActive),
    IsDeleted: toBool(value.IsDeleted ?? value.isDeleted),
    RoleName: String(value.RoleName ?? value.roleName ?? ""),
  };
}

function normalizeUsersCollection(value: unknown): UserResponseDto[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.Items)
      ? value.Items
      : isObject(value) && Array.isArray(value.items)
        ? value.items
        : [];
  return source.map(normalizeUser).filter((item): item is UserResponseDto => item !== null);
}

function normalizeRole(value: unknown): RoleResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.Id ?? value.id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;
  return {
    Id: String(rawId),
    Name: String(value.Name ?? value.name ?? ""),
    Description: String(value.Description ?? value.description ?? ""),
  };
}

function normalizeRolesCollection(value: unknown): RoleResponseDto[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.Items)
      ? value.Items
      : isObject(value) && Array.isArray(value.items)
        ? value.items
        : [];
  return source.map(normalizeRole).filter((item): item is RoleResponseDto => item !== null);
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    const message = isObject(data) ? String(data.message ?? data.Message ?? "") || `HTTP ${response.status}` : `HTTP ${response.status}`;
    throw new Error(message);
  }
  return data;
}

function toPagedQuery(requestDto: UsersPagedRequest): string {
  const params = new URLSearchParams();
  params.set("PageNumber", String(requestDto.PageNumber));
  params.set("PageSize", String(requestDto.PageSize));
  if (requestDto.Search?.trim()) params.set("Search", requestDto.Search.trim());
  if (typeof requestDto.IsActive === "boolean") params.set("IsActive", String(requestDto.IsActive));
  if (requestDto.RoleId?.trim()) params.set("RoleId", requestDto.RoleId.trim());
  return params.toString();
}

export const usersApi = {
  async create(payload: CreateUserRequestDto): Promise<UserResponseDto | null> {
    const raw = await request("/api/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeUser(unwrapData(raw));
  },

  async update(id: string, payload: UpdateUserRequestDto): Promise<UserResponseDto | null> {
    const raw = await request(`/api/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeUser(unwrapData(raw));
  },

  async updateStatus(id: string, payload: UpdateUserStatusRequestDto): Promise<UserResponseDto | null> {
    const raw = await request(`/api/users/${id}/status`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeUser(unwrapData(raw));
  },

  async resetPassword(id: string, payload: ResetPasswordRequestDto): Promise<void> {
    await request(`/api/users/${id}/reset-password`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async revokeSessions(id: string): Promise<void> {
    await request(`/api/users/${id}/revoke-sessions`, {
      method: "POST",
    });
  },

  async getMe(): Promise<UserResponseDto> {
    const raw = await request("/api/users/me");
    const user = normalizeUser(unwrapData(raw));
    if (!user) throw new Error("تعذر تحميل ملف المستخدم الحالي.");
    return user;
  },

  async changeMyPassword(payload: ChangePasswordRequestDto): Promise<void> {
    await request("/api/users/me/change-password", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getAll(): Promise<UserResponseDto[]> {
    const raw = await request("/api/users");
    return normalizeUsersCollection(unwrapData(raw));
  },

  async getPaged(requestDto: UsersPagedRequest): Promise<UsersPagedResult> {
    const raw = await request(`/api/users/paged?${toPagedQuery(requestDto)}`);
    const unwrapped = unwrapData(raw);
    const items = normalizeUsersCollection(unwrapped);
    const totalCount = isObject(unwrapped)
      ? toNumber(unwrapped.TotalCount ?? unwrapped.totalCount ?? unwrapped.Count ?? unwrapped.count)
      : items.length;
    return {
      Items: items,
      TotalCount: totalCount || items.length,
      PageNumber: requestDto.PageNumber,
      PageSize: requestDto.PageSize,
    };
  },

  async getById(id: string): Promise<UserResponseDto> {
    const raw = await request(`/api/users/${id}`);
    const user = normalizeUser(unwrapData(raw));
    if (!user) throw new Error("تعذر تحميل بيانات المستخدم.");
    return user;
  },

  async remove(id: string): Promise<void> {
    await request(`/api/users/${id}`, { method: "DELETE" });
  },
};

export const rolesApi = {
  async getAll(): Promise<RoleResponseDto[]> {
    const raw = await request("/api/roles");
    return normalizeRolesCollection(unwrapData(raw));
  },

  async getById(id: string): Promise<RoleResponseDto> {
    const raw = await request(`/api/roles/${id}`);
    const role = normalizeRole(unwrapData(raw));
    if (!role) throw new Error("تعذر تحميل بيانات الدور.");
    return role;
  },
};
