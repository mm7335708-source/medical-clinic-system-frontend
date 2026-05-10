import type { ReactNode } from "react";

type UserDetailRowProps = {
  label: string;
  value: ReactNode;
};

export default function UserDetailRow({ label, value }: UserDetailRowProps) {
  return (
    <div className="userDetailRow">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
