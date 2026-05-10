type DashboardStatCardProps = {
  title: string;
  value: number | string;
  icon: string;
  tone?: "default" | "success" | "warning" | "danger" | "info";
  subtitle?: string;
};

export default function DashboardStatCard({ title, value, icon, tone = "default", subtitle }: DashboardStatCardProps) {
  return (
    <article className={`dashboardStatCard dashboardStatCard${tone[0].toUpperCase()}${tone.slice(1)}`}>
      <div className="dashboardStatHead">
        <span className="dashboardStatTitle">{title}</span>
        <span className="dashboardStatIcon" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="dashboardStatValue">{value}</div>
      {subtitle ? <div className="dashboardStatSub">{subtitle}</div> : null}
    </article>
  );
}
