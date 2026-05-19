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
import { unwrapApiResponse } from "./apiResponse";
import { httpClient } from "./httpClient";
import { normalizePagedResult } from "./paged";

type UnknownRecord = Record<string, unknown>;

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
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
    const raw = await httpClient.post<unknown>("/api/users", payload);
    return normalizeUser(unwrapData(unwrapApiResponse(raw)));
  },

  async update(id: string, payload: UpdateUserRequestDto): Promise<UserResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/users/${id}`, payload);
    return normalizeUser(unwrapData(unwrapApiResponse(raw)));
  },

  async updateStatus(id: string, payload: UpdateUserStatusRequestDto): Promise<UserResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/users/${id}/status`, payload);
    return normalizeUser(unwrapData(unwrapApiResponse(raw)));
  },

  async resetPassword(id: string, payload: ResetPasswordRequestDto): Promise<void> {
    await httpClient.put<unknown>(`/api/users/${id}/reset-password`, {
      newPassword: payload.NewPassword,
      confirmNewPassword: payload.ConfirmPassword,
    });
  },

  async revokeSessions(id: string): Promise<void> {
    await httpClient.post<unknown>(`/api/users/${id}/revoke-sessions`);
  },

  async getMe(): Promise<UserResponseDto> {
    const raw = await httpClient.get<unknown>("/api/users/me");
    const user = normalizeUser(unwrapData(unwrapApiResponse(raw)));
    if (!user) throw new Error("???? ????? ??? ???????? ??????.");
    return user;
  },

  async changeMyPassword(payload: ChangePasswordRequestDto): Promise<void> {
    await httpClient.put<unknown>("/api/users/me/change-password", payload);
  },

  async getAll(): Promise<UserResponseDto[]> {
    const raw = await httpClient.get<unknown>("/api/users");
    return normalizeUsersCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getPaged(requestDto: UsersPagedRequest): Promise<UsersPagedResult> {
    const raw = await httpClient.get<unknown>(`/api/users/paged?${toPagedQuery(requestDto)}`);
    const paged = normalizePagedResult<unknown>(raw);
    const items = normalizeUsersCollection(paged.items);
    return {
      Items: items,
      TotalCount: paged.totalCount || items.length,
      PageNumber: paged.pageNumber || requestDto.PageNumber,
      PageSize: paged.pageSize || requestDto.PageSize,
    };
  },

  async getById(id: string): Promise<UserResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/users/${id}`);
    const user = normalizeUser(unwrapData(unwrapApiResponse(raw)));
    if (!user) throw new Error("???? ????? ?????? ????????.");
    return user;
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete<unknown>(`/api/users/${id}`);
  },
};

export const rolesApi = {
  async getAll(): Promise<RoleResponseDto[]> {
    const raw = await httpClient.get<unknown>("/api/roles");
    return normalizeRolesCollection(unwrapApiResponse<unknown>(raw));
  },

  async getById(id: string): Promise<RoleResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/roles/${id}`);
    const role = normalizeRole(unwrapApiResponse<unknown>(raw));
    if (!role) throw new Error("???? ????? ?????? ?????.");
    return role;
  },
};
