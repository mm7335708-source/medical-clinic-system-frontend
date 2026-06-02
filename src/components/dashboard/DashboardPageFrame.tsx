import type { ReactNode } from "react";
import DashboardAreaNav from "./DashboardAreaNav";

type DashboardPageFrameProps = {
  title: string;
  subtitle: string;
  clinicName: string;
  roleLabel: string;
  isUsingFallback: boolean;
  children: ReactNode;
};

export default function DashboardPageFrame({
  title,
  subtitle,
  clinicName,
  roleLabel,
  isUsingFallback,
  children,
}: DashboardPageFrameProps) {
  return (
    <div className="page dashboardPage pageDashboard pageWide dashboardWidePage w-full">
      <section className="dashboardHero dashboardHeroClinic dashboardHeroCompact">
        <div>
          <h1 className="dashboardHeroTitle">{title}</h1>
          <p className="dashboardHeroSub">{subtitle}</p>
          <div className="dashboardScopeRow">
            <span className="dashboardScopeChip">نطاق التشغيل: {clinicName}</span>
            <span className="dashboardScopeChip">الدور الحالي: {roleLabel}</span>
            <span className="dashboardScopeChip">نمط التشغيل الداخلي للعيادة</span>
            {isUsingFallback ? <span className="dashboardScopeChip">بيانات احتياطية</span> : null}
          </div>
        </div>
      </section>

      <DashboardAreaNav />
      {children}
    </div>
  );
}
