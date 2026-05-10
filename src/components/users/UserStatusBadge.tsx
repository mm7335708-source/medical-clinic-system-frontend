import { getUserStatusBadgeClass, getUserStatusLabel } from "../../types/user";

export default function UserStatusBadge({ isActive }: { isActive: boolean }) {
  return <span className={`badge ${getUserStatusBadgeClass(isActive)}`}>{getUserStatusLabel(isActive)}</span>;
}
