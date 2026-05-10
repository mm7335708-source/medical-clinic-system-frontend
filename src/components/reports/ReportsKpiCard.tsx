type ReportsKpiCardProps = {
  title: string;
  value: string | number;
  subtitle?: string;
  tone?: "default" | "info" | "success" | "warning" | "danger";
};

export default function ReportsKpiCard({ title, value, subtitle, tone = "default" }: ReportsKpiCardProps) {
  return (
    <article className={`reportsKpiCard reportsKpiCard${tone[0].toUpperCase()}${tone.slice(1)}`}>
      <div className="reportsKpiTitle">{title}</div>
      <div className="reportsKpiValue">{value}</div>
      {subtitle ? <div className="reportsKpiSub">{subtitle}</div> : null}
    </article>
  );
}
