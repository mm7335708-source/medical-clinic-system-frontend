import { Link } from "react-router-dom";
import DashboardAppointmentRow from "../components/dashboard/DashboardAppointmentRow";
import DashboardAreaNav from "../components/dashboard/DashboardAreaNav";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import DashboardStatCard from "../components/dashboard/DashboardStatCard";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

const focusCards = [
  {
    title: "تشغيل اليوم",
    text: "مواعيد اليوم والزيارات والمتابعات المباشرة.",
    to: "/dashboard/today",
  },
  {
    title: "إدارة المواعيد",
    text: "عرض المواعيد القادمة وتحديد أولويات فريق الاستقبال.",
    to: "/dashboard/appointments",
  },
  {
    title: "الزيارات",
    text: "ملخص الزيارات اليومية والأسبوعية والشهرية.",
    to: "/dashboard/visits",
  },
  {
    title: "الأطباء",
    text: "متابعة أكثر الأطباء انشغالا اليوم.",
    to: "/dashboard/doctors",
  },
  {
    title: "نشاط العيادة",
    text: "ملخص حركة العيادة الحالية ضمن نفس النطاق.",
    to: "/dashboard/clinics",
  },
  {
    title: "الأداء",
    text: "الإنجاز والتحويل ومقارنة المواعيد بالزيارات.",
    to: "/dashboard/performance",
  },
];

export default function HomePage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage">
        <div className="alert alertInfo">جاري تهيئة لوحة تشغيل العيادة...</div>
      </div>
    );
  }

  return (
    <div className="page dashboardPage">
      <section className="dashboardHero dashboardHeroClinic">
        <div>
          <h1 className="dashboardHeroTitle">لوحة تشغيل العيادة</h1>
          <p className="dashboardHeroSub">
            نظرة عامة مركزة لطاقم العيادة. تعرض أهم مؤشرات اليوم داخل نطاق العيادة الحالية دون خلط مع تجربة حجز المريض الذاتي.
          </p>
          <div className="dashboardScopeRow">
            <span className="dashboardScopeChip">نطاق التشغيل: {model.clinicName}</span>
            <span className="dashboardScopeChip">الدور الحالي: {roleLabel}</span>
            <span className="dashboardScopeChip">نمط التشغيل الداخلي للعيادة</span>
            {isUsingFallback ? <span className="dashboardScopeChip">بيانات احتياطية</span> : null}
          </div>
        </div>

        <div className="dashboardQuickActions">
          <Link className="button buttonPrimary" to="/appointments">
            + إنشاء موعد
          </Link>
          <Link className="button buttonSecondary" to="/patients">
            + تسجيل مريض
          </Link>
          <Link className="button buttonSecondary" to="/patient-visits">
            + تسجيل زيارة
          </Link>
          <Link className="button buttonSecondary" to="/doctor-schedules">
            إدارة الجداول
          </Link>
        </div>
      </section>

      <DashboardAreaNav />

      {isLoading ? <div className="alert alertInfo">جاري تحميل بيانات لوحة التشغيل...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="dashboardStatsGrid" aria-label="ملخص تشغيلي">
        <DashboardStatCard title="مرضى ضمن النطاق" value={model.totalPatients} icon="👥" />
        <DashboardStatCard title="أطباء العيادة" value={model.totalDoctors} icon="🩺" />
        <DashboardStatCard title="مواعيد اليوم" value={model.todayAppointmentsCount} icon="📌" tone="info" />
        <DashboardStatCard title="زيارات اليوم" value={model.todayVisits} icon="🧾" tone="info" />
        <DashboardStatCard title="المواعيد القادمة" value={model.upcomingAppointments.length} icon="📅" />
        <DashboardStatCard title="معدل الإنجاز اليومي" value={`${model.completionRate}%`} icon="📈" tone="success" />
      </section>

      <section className="dashboardGridTwo" aria-label="لقطة اليوم">
        <article className="panelCard dashboardPriorityPanel">
          <DashboardSectionHeader
            title="لقطة اليوم داخل العيادة"
            subtitle="أرقام تشغيلية سريعة تساعد الاستقبال والإدارة على المتابعة الفورية."
            actions={
              <Link className="button buttonSecondary" to="/dashboard/today">
                فتح صفحة اليوم
              </Link>
            }
          />

          <div className="dashboardTodayMetrics">
            <div className="dashboardTodayMetric">
              <span>مواعيد اليوم</span>
              <strong>{model.clinicActivity.appointmentsToday}</strong>
            </div>
            <div className="dashboardTodayMetric">
              <span>زيارات اليوم</span>
              <strong>{model.clinicActivity.visitsToday}</strong>
            </div>
            <div className="dashboardTodayMetric">
              <span>متابعات مجدولة اليوم</span>
              <strong>{model.clinicActivity.followUpsToday}</strong>
            </div>
          </div>

          <div className="dashboardCompactList">
            {model.todayAppointments.length === 0 ? (
              <div className="emptyState">لا توجد مواعيد مسجلة لهذا اليوم.</div>
            ) : (
              model.todayAppointments.slice(0, 4).map((item) => <DashboardAppointmentRow key={item.id} item={item} />)
            )}
          </div>
        </article>

        <article className="panelCard">
          <DashboardSectionHeader title="أبرز النقاط التشغيلية" subtitle="انتقل بسرعة إلى القسم المناسب بدون ازدحام في الصفحة الرئيسية." />
          <div className="dashboardOverviewLinks">
            {focusCards.map((card) => (
              <Link key={card.to} className="dashboardOverviewLinkCard" to={card.to}>
                <h4>{card.title}</h4>
                <p>{card.text}</p>
              </Link>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
