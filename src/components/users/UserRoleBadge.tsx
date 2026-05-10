import { isDoctorRoleName } from "../../types/user";

function getRoleBadgeClass(roleName: string): string {
  const normalized = roleName.trim().toLowerCase();
  if (normalized.includes("admin") || normalized.includes("مدير")) return "badgeDanger";
  if (isDoctorRoleName(roleName)) return "badgeOk";
  if (normalized.includes("reception") || normalized.includes("staff") || normalized.includes("استقبال")) return "badgeNeutral";
  return "badgeNeutral";
}

export default function UserRoleBadge({ roleName }: { roleName: string }) {
  return <span className={`badge ${getRoleBadgeClass(roleName)}`}>{roleName || "—"}</span>;
}
