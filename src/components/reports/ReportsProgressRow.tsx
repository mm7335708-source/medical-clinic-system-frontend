type ReportsProgressRowProps = {
  label: string;
  value: number;
  maxValue: number;
  subtitle?: string;
};

function toPercent(value: number, maxValue: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(maxValue) || maxValue <= 0) return 0;
  const ratio = Math.round((value / maxValue) * 100);
  if (ratio < 0) return 0;
  if (ratio > 100) return 100;
  return ratio;
}

export default function ReportsProgressRow({ label, value, maxValue, subtitle }: ReportsProgressRowProps) {
  const width = toPercent(value, maxValue);

  return (
    <div className="reportsProgressRow">
      <div className="reportsProgressTop">
        <div className="reportsProgressLabel">{label}</div>
        <strong className="reportsProgressValue">{value}</strong>
      </div>
      <div className="reportsProgressTrack">
        <div className="reportsProgressBar" style={{ width: `${width}%` }} />
      </div>
      {subtitle ? <div className="reportsProgressSub">{subtitle}</div> : null}
    </div>
  );
}
