import { Link } from "react-router-dom";
import DashboardAppointmentRow from "../components/dashboard/DashboardAppointmentRow";
import DashboardPageFrame from "../components/dashboard/DashboardPageFrame";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import DashboardStatCard from "../components/dashboard/DashboardStatCard";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

export default function DashboardAppointmentsPage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage pageDashboard pageWide dashboardWidePage w-full">
        <div className="alert alertInfo">جاري تهيئة صفحة المواعيد...</div>
      </div>
    );
  }

  return (
    <DashboardPageFrame
      title="لوحة المواعيد"
      subtitle="متابعة المواعيد القادمة ضمن نطاق العيادة الحالية فقط."
      clinicName={model.clinicName}
      roleLabel={roleLabel}
      isUsingFallback={isUsingFallback}
    >
      {isLoading ? <div className="alert alertInfo">جاري تحميل بيانات المواعيد...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="dashboardStatsGrid">
        <DashboardStatCard title="إجمالي المواعيد" value={model.totalAppointments} icon="📅" />
        <DashboardStatCard title="مواعيد اليوم" value={model.todayAppointmentsCount} icon="📌" tone="info" />
        <DashboardStatCard title="معلقة" value={model.pendingAppointmentsCount} icon="⏳" tone="warning" />
        <DashboardStatCard title="مؤكدة" value={model.confirmedAppointmentsCount} icon="✅" tone="success" />
      </section>

      <article className="panelCard">
        <DashboardSectionHeader
          title="المواعيد القادمة"
          subtitle="قائمة تشغيلية لمواعيد اليوم المتبقية والأيام القادمة."
          actions={
            <Link className="button buttonPrimary" to="/appointments">
              فتح إدارة المواعيد
            </Link>
          }
        />
        <div className="dashboardUpcomingList">
          {model.upcomingAppointments.length === 0 ? (
            <div className="emptyState">لا توجد مواعيد قادمة حالياً.</div>
          ) : (
            model.upcomingAppointments.map((item) => <DashboardAppointmentRow key={item.id} item={item} />)
          )}
        </div>
      </article>
    </DashboardPageFrame>
  );
}
