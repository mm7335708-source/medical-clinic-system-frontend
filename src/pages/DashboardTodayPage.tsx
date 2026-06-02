import { Link } from "react-router-dom";
import DashboardAppointmentRow from "../components/dashboard/DashboardAppointmentRow";
import DashboardPageFrame from "../components/dashboard/DashboardPageFrame";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import DashboardVisitRow from "../components/dashboard/DashboardVisitRow";
import DashboardStatCard from "../components/dashboard/DashboardStatCard";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

export default function DashboardTodayPage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage pageDashboard pageWide dashboardWidePage w-full">
        <div className="alert alertInfo">جاري تهيئة صفحة اليوم...</div>
      </div>
    );
  }

  return (
    <DashboardPageFrame
      title="تشغيل اليوم"
      subtitle="متابعة مواعيد وزيارات اليوم داخل نطاق العيادة الحالية."
      clinicName={model.clinicName}
      roleLabel={roleLabel}
      isUsingFallback={isUsingFallback}
    >
      {isLoading ? <div className="alert alertInfo">جاري تحميل بيانات اليوم...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="dashboardStatsGrid">
        <DashboardStatCard title="مواعيد اليوم" value={model.todayAppointmentsCount} icon="📌" tone="info" />
        <DashboardStatCard title="زيارات اليوم" value={model.todayVisits} icon="🧾" tone="info" />
        <DashboardStatCard title="متابعات اليوم" value={model.clinicActivity.followUpsToday} icon="📍" />
        <DashboardStatCard title="غير مكتملة بعد" value={model.unattendedAppointments} icon="⏳" tone="warning" />
      </section>

      <section className="dashboardGridTwo">
        <article className="panelCard">
          <DashboardSectionHeader title="مواعيد اليوم" subtitle="قائمة تشغيلية مباشرة لفريق الاستقبال." />
          <div className="dashboardCompactList">
            {model.todayAppointments.length === 0 ? (
              <div className="emptyState">لا توجد مواعيد اليوم داخل نطاق العيادة.</div>
            ) : (
              model.todayAppointments.map((item) => <DashboardAppointmentRow key={item.id} item={item} />)
            )}
          </div>
        </article>

        <article className="panelCard">
          <DashboardSectionHeader
            title="الزيارات المسجلة اليوم"
            subtitle="آخر الزيارات المسجلة لنفس يوم التشغيل."
            actions={
              <Link className="button buttonSecondary" to="/patient-visits">
                فتح إدارة الزيارات
              </Link>
            }
          />
          <div className="dashboardCompactList">
            {model.recentVisits.filter((item) => item.visitDate.startsWith(model.todayDateOnly)).length === 0 ? (
              <div className="emptyState">لا توجد زيارات مسجلة اليوم.</div>
            ) : (
              model.recentVisits
                .filter((item) => item.visitDate.startsWith(model.todayDateOnly))
                .map((item) => <DashboardVisitRow key={item.id} item={item} />)
            )}
          </div>
        </article>
      </section>
    </DashboardPageFrame>
  );
}
