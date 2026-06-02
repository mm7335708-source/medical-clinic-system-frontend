import DashboardPageFrame from "../components/dashboard/DashboardPageFrame";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import DashboardStatCard from "../components/dashboard/DashboardStatCard";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

export default function DashboardPerformancePage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage pageDashboard pageWide dashboardWidePage w-full">
        <div className="alert alertInfo">جاري تهيئة صفحة الأداء...</div>
      </div>
    );
  }

  return (
    <DashboardPageFrame
      title="مؤشرات الأداء"
      subtitle="معدل الإنجاز والتحويل ومقارنة المواعيد بالزيارات داخل العيادة الحالية."
      clinicName={model.clinicName}
      roleLabel={roleLabel}
      isUsingFallback={isUsingFallback}
    >
      {isLoading ? <div className="alert alertInfo">جاري تحميل مؤشرات الأداء...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="dashboardStatsGrid">
        <DashboardStatCard title="معدل الإنجاز" value={`${model.completionRate}%`} icon="📈" tone="success" />
        <DashboardStatCard title="معدل التحويل" value={`${model.visitConversionRate}%`} icon="🎯" tone="info" />
        <DashboardStatCard title="غير مكتملة بعد" value={model.unattendedAppointments} icon="⏳" tone="warning" />
        <DashboardStatCard title="المواعيد مقابل الزيارات" value={`${model.totalAppointments} / ${model.totalVisits}`} icon="⚖️" />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <DashboardSectionHeader title="جودة التنفيذ اليومي" subtitle="النسبة الأعلى تعني قدرة أفضل على إكمال المواعيد." />
          <div className="dashboardPerformanceCard">
            <span>معدل إنجاز المواعيد اليوم</span>
            <strong>{model.completionRate}%</strong>
            <div className="dashboardProgressTrack">
              <div className="dashboardProgressBar" style={{ width: `${model.completionRate}%` }}></div>
            </div>
          </div>
        </article>

        <article className="panelCard">
          <DashboardSectionHeader title="تحويل الموعد إلى زيارة" subtitle="مؤشر كفاءة تحويل الحجز إلى زيارة فعلية." />
          <div className="dashboardPerformanceCard">
            <span>معدل التحويل</span>
            <strong>{model.visitConversionRate}%</strong>
            <div className="dashboardProgressTrack">
              <div className="dashboardProgressBar dashboardProgressBarSuccess" style={{ width: `${model.visitConversionRate}%` }}></div>
            </div>
          </div>
        </article>
      </section>
    </DashboardPageFrame>
  );
}
