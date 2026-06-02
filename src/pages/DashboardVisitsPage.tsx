import { Link } from "react-router-dom";
import DashboardPageFrame from "../components/dashboard/DashboardPageFrame";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import DashboardStatCard from "../components/dashboard/DashboardStatCard";
import DashboardVisitRow from "../components/dashboard/DashboardVisitRow";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

export default function DashboardVisitsPage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage pageDashboard pageWide dashboardWidePage w-full">
        <div className="alert alertInfo">جاري تهيئة صفحة الزيارات...</div>
      </div>
    );
  }

  return (
    <DashboardPageFrame
      title="لوحة الزيارات"
      subtitle="ملخص زيارات المرضى داخل نطاق العيادة الحالية."
      clinicName={model.clinicName}
      roleLabel={roleLabel}
      isUsingFallback={isUsingFallback}
    >
      {isLoading ? <div className="alert alertInfo">جاري تحميل بيانات الزيارات...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="dashboardStatsGrid">
        <DashboardStatCard title="إجمالي الزيارات" value={model.totalVisits} icon="🧾" />
        <DashboardStatCard title="زيارات اليوم" value={model.todayVisits} icon="📌" tone="info" />
        <DashboardStatCard title="زيارات الأسبوع" value={model.thisWeekVisits} icon="📊" />
        <DashboardStatCard title="زيارات الشهر" value={model.thisMonthVisits} icon="📈" />
      </section>

      <article className="panelCard">
        <DashboardSectionHeader
          title="آخر الزيارات المسجلة"
          subtitle="تسلسل زمني للزيارات الأخيرة لتسهيل المتابعة."
          actions={
            <Link className="button buttonSecondary" to="/patient-visits">
              فتح إدارة الزيارات
            </Link>
          }
        />
        <div className="dashboardCompactList">
          {model.recentVisits.length === 0 ? (
            <div className="emptyState">لا توجد زيارات مسجلة داخل نطاق العيادة.</div>
          ) : (
            model.recentVisits.map((item) => <DashboardVisitRow key={item.id} item={item} />)
          )}
        </div>
      </article>
    </DashboardPageFrame>
  );
}
