export type UserResponseDto = {
  Id: string;
  FullName: string;
  UserName: string;
  Email: string;
  PhoneNumber: string;
  RoleId: string;
  DoctorId: string | null;
  IsActive: boolean;
  IsDeleted: boolean;
  RoleName: string;
};

export type RoleResponseDto = {
  Id: string;
  Name: string;
  Description: string;
};

export type CreateUserRequestDto = {
  FullName: string;
  UserName: string;
  Email: string;
  PhoneNumber: string;
  Password: string;
  RoleId: string;
  DoctorId: string | null;
  IsActive: boolean;
};

export type UpdateUserRequestDto = {
  FullName: string;
  UserName: string;
  Email: string;
  PhoneNumber: string;
  RoleId: string;
  DoctorId: string | null;
  IsActive: boolean;
};

export type UpdateUserStatusRequestDto = {
  IsActive: boolean;
};

export type ChangePasswordRequestDto = {
  CurrentPassword: string;
  NewPassword: string;
  ConfirmPassword: string;
};

export type ResetPasswordRequestDto = {
  NewPassword: string;
  ConfirmPassword: string;
};

export type UsersPagedResult = {
  Items: UserResponseDto[];
  TotalCount: number;
  PageNumber: number;
  PageSize: number;
};

export type UsersPagedRequest = {
  PageNumber: number;
  PageSize: number;
  Search?: string;
  IsActive?: boolean;
  RoleId?: string;
};

export type UserFormState = {
  FullName: string;
  UserName: string;
  Email: string;
  PhoneNumber: string;
  Password: string;
  RoleId: string;
  DoctorId: string;
  IsActive: boolean;
};

export type UserFormErrors = Partial<Record<keyof UserFormState, string>>;

export const userValidationLimits = {
  FullName: 150,
  UserName: 100,
  Email: 200,
  PhoneNumber: 30,
  Password: 200,
} as const;

export function createDefaultUserFormState(): UserFormState {
  return {
    FullName: "",
    UserName: "",
    Email: "",
    PhoneNumber: "",
    Password: "",
    RoleId: "",
    DoctorId: "",
    IsActive: true,
  };
}

export function isDoctorRoleName(roleName: string): boolean {
  const normalized = roleName.trim().toLowerCase();
  if (!normalized) return false;
  return normalized.includes("doctor") || normalized.includes("طبيب");
}

export function getUserStatusBadgeClass(value: boolean): "badgeOk" | "badgeWarn" {
  return value ? "badgeOk" : "badgeWarn";
}

export function getUserStatusLabel(value: boolean): string {
  return value ? "نشط" : "غير نشط";
}

export function getRoleDisplayName(roleName: string): string {
  const normalized = roleName.trim().toLowerCase();
  if (normalized.includes("admin")) return "مدير النظام";
  if (normalized.includes("reception")) return "موظف استقبال";
  if (normalized.includes("doctor")) return "طبيب";
  return roleName || "غير محدد";
}
