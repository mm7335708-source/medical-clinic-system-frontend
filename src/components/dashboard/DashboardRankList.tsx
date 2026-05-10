import type { DashboardRankItem } from "../../types/dashboard";

type DashboardRankListProps = {
  items: DashboardRankItem[];
  emptyText: string;
  countLabel: string;
};

export default function DashboardRankList({ items, emptyText, countLabel }: DashboardRankListProps) {
  if (items.length === 0) {
    return <div className="emptyState">{emptyText}</div>;
  }

  return (
    <div className="dashboardRankList">
      {items.map((item, index) => (
        <div className="dashboardRankItem" key={item.id}>
          <div className="dashboardRankOrder">{index + 1}</div>
          <div className="dashboardRankContent">
            <div className="dashboardRankName">{item.name}</div>
            {item.subtitle ? <div className="dashboardRankSub">{item.subtitle}</div> : null}
          </div>
          <div className="dashboardRankCount">
            {item.count}
            <span>{countLabel}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
