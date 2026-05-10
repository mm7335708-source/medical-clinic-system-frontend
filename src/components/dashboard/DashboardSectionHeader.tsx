import type { ReactNode } from "react";

type DashboardSectionHeaderProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
};

export default function DashboardSectionHeader({ title, subtitle, actions }: DashboardSectionHeaderProps) {
  return (
    <div className="dashboardSectionHeader">
      <div>
        <h3 className="dashboardSectionTitle">{title}</h3>
        {subtitle ? <p className="dashboardSectionSub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="dashboardSectionActions">{actions}</div> : null}
    </div>
  );
}
