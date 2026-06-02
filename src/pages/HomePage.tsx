import { Link } from "react-router-dom";
import {
  BarChart3,
  CalendarCheck,
  CalendarPlus2,
  ClipboardPlus,
  Stethoscope,
  UsersRound,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DashboardAppointmentRow from "../components/dashboard/DashboardAppointmentRow";
import DashboardAreaNav from "../components/dashboard/DashboardAreaNav";
import DashboardSectionHeader from "../components/dashboard/DashboardSectionHeader";
import { getStatusMeta } from "../types/appointment";
import { useClinicDashboardData } from "../dashboard/useClinicDashboard";

const statusColors = ["#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b"];

function EmptyChartState({ text }: { text: string }) {
  return <div className="grid h-[240px] place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">{text}</div>;
}


function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name?: string; value?: number }>; label?: string }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs shadow-md">
      {label ? <div className="mb-1 font-semibold text-slate-700">{label}</div> : null}
      {payload.map((entry, index) => (
        <div key={`${entry.name ?? "line"}-${index}`} className="flex items-center justify-between gap-3 text-slate-700">
          <span>{entry.name ?? "غير محدد"}</span>
          <strong>{entry.value ?? 0}</strong>
        </div>
      ))}
    </div>
  );
}

function truncateAxisName(value: string) {
  return value.length > 18 ? `${value.slice(0, 18)}…` : value;
}

export default function HomePage() {
  const { model, isLoading, isUsingFallback, errorMessage, roleLabel } = useClinicDashboardData();

  if (!model) {
    return (
      <div className="page dashboardPage pageDashboard pageWide">
        <div className="alert alertInfo">جاري تهيئة لوحة تشغيل العيادة...</div>
      </div>
    );
  }

  const kpis = [
    { label: "مرضى ضمن النطاق", value: model.totalPatients, icon: UsersRound, helper: "الملفات النشطة داخل العيادة" },
    { label: "أطباء العيادة", value: model.totalDoctors, icon: Stethoscope, helper: "الكوادر المتاحة للتشغيل" },
    { label: "مواعيد اليوم", value: model.todayAppointmentsCount, icon: CalendarCheck, helper: "إجمالي الحجوزات اليومية" },
    { label: "زيارات اليوم", value: model.todayVisits, icon: ClipboardPlus, helper: "الزيارات المسجلة فعلياً" },
    { label: "المواعيد القادمة", value: model.upcomingAppointments.length, icon: CalendarPlus2, helper: "ضمن النطاق الزمني القريب" },
    { label: "معدل الإنجاز اليومي", value: `${model.completionRate}%`, icon: BarChart3, helper: "نسبة الإكمال اليوم" },
  ];

  const comparisonData = [
    { name: "المواعيد", value: model.todayAppointmentsCount },
    { name: "الزيارات", value: model.todayVisits },
  ];

  const directStatusDistribution = [
    { name: "مجدول", value: model.pendingAppointmentsCount },
    { name: "مؤكد", value: model.confirmedAppointmentsCount },
    { name: "مكتمل", value: model.completedAppointmentsCount },
    { name: "ملغي", value: model.cancelledAppointmentsCount },
    { name: "لم يحضر", value: model.noShowAppointmentsCount },
  ].filter((item) => item.value > 0);

  const derivedStatusMap = new Map<string, number>();
  model.todayAppointments.forEach((item) => {
    const label = getStatusMeta(item.status).label;
    derivedStatusMap.set(label, (derivedStatusMap.get(label) ?? 0) + 1);
  });

  const derivedStatusDistribution = [...derivedStatusMap.entries()]
    .map(([name, value]) => ({ name, value }))
    .filter((item) => item.value > 0);

  const statusDistribution = directStatusDistribution.length > 0 ? directStatusDistribution : derivedStatusDistribution;

  const busyDoctorsData = model.busyDoctors.map((item) => ({
    name: item.name,
    count: item.count,
  }));

  const clinicsActivityData = [
    {
      name: model.clinicName,
      appointments: model.clinicActivity.appointmentsToday,
      visits: model.clinicActivity.visitsToday,
    },
  ].filter((item) => item.appointments > 0 || item.visits > 0);

  return (
    <div className="page dashboardPage dashboardWidePage pageDashboard pageWide w-full space-y-2 px-0.5 lg:px-1">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_28px_rgba(15,23,42,0.08)] lg:p-5">
        <div className="grid gap-3 xl:grid-cols-[1fr_auto] xl:items-center">
          <div className="space-y-1.5">
            <h1 className="text-[30px] font-black tracking-tight text-slate-900">لوحة تشغيل العيادة</h1>
            <p className="max-w-4xl text-sm text-slate-600">نظرة عامة مركزة لأهم مؤشرات اليوم داخل نطاق العيادة الحالية</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">النطاق: {model.clinicName}</span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">الدور: {roleLabel}</span>
              {isUsingFallback ? <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">بيانات احتياطية</span> : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 xl:justify-end">
            <Link className="button buttonPrimary !px-3 !py-1.5 text-sm" to="/appointments">إنشاء موعد</Link>
            <Link className="button buttonSecondary !px-3 !py-1.5 text-sm" to="/patients">تسجيل مريض</Link>
            <Link className="button buttonSecondary !px-3 !py-1.5 text-sm" to="/patient-visits">تسجيل زيارة</Link>
            <Link className="button buttonSecondary !px-3 !py-1.5 text-sm" to="/doctor-schedules">إدارة الجداول</Link>
          </div>
        </div>
      </section>

      <DashboardAreaNav />
      {isLoading ? <div className="alert alertInfo">جاري تحميل بيانات لوحة التشغيل...</div> : null}
      {errorMessage ? <div className="alert alertWarning">{errorMessage}</div> : null}

      <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
        {kpis.map((item) => (
          <article key={item.label} className="rounded-xl border border-slate-200 bg-white p-3 shadow-[0_8px_16px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-600">{item.label}</p>
              <span className="grid h-8 w-8 place-items-center rounded-md border border-cyan-200/80 bg-cyan-50 text-cyan-700">
                <item.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-1.5 text-[28px] font-extrabold leading-none text-slate-900">{item.value}</p>
            <p className="mt-1 text-[11px] text-slate-500">{item.helper}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(420px,1fr))] max-[980px]:grid-cols-1">
        <article className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_10px_22px_rgba(15,23,42,0.07)]">
          <DashboardSectionHeader title="مقارنة المواعيد والزيارات" subtitle="مؤشر سريع لأداء اليوم داخل العيادة" />
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} barCategoryGap={44}>
                <XAxis dataKey="name" tick={{ fill: "#334155", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value) => [value, "العدد"]} />
                <Bar dataKey="value" name="القيمة" radius={[8, 8, 0, 0]} fill="#0ea5e9">
                  <LabelList dataKey="value" position="top" fill="#0f172a" fontSize={12} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_10px_22px_rgba(15,23,42,0.07)]">
          <DashboardSectionHeader title="توزيع حالات المواعيد" subtitle="حسب حالات المواعيد المتوفرة في بيانات اللوحة" />
          {statusDistribution.length === 0 ? (
            <EmptyChartState text="لا توجد بيانات كافية لعرض توزيع الحالات حالياً." />
          ) : (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusDistribution} dataKey="value" nameKey="name" innerRadius={56} outerRadius={86} paddingAngle={2}>
                    {statusDistribution.map((_, index) => (
                      <Cell key={`status-cell-${index}`} fill={statusColors[index % statusColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend verticalAlign="bottom" height={36} formatter={(value) => <span className="text-xs text-slate-700">{String(value)}</span>} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      <section className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(420px,1fr))] max-[980px]:grid-cols-1">
        <article className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_10px_22px_rgba(15,23,42,0.07)]">
          <DashboardSectionHeader title="نشاط الأطباء اليوم" subtitle="الأطباء الأكثر انشغالاً حسب عدد المواعيد" />
          {busyDoctorsData.length === 0 ? (
            <EmptyChartState text="لا توجد بيانات نشاط كافية للأطباء اليوم." />
          ) : (
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={busyDoctorsData} layout="vertical" margin={{ left: 24, right: 28, top: 8, bottom: 8 }}>
                  <XAxis type="number" tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    orientation="right"
                    width={140}
                    tick={{ fill: "#334155", fontSize: 12 }}
                    tickFormatter={truncateAxisName}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip formatter={(value) => [value, "عدد المواعيد"]} labelFormatter={(value) => String(value)} />
                  <Bar dataKey="count" name="عدد المواعيد" radius={[8, 8, 8, 8]} fill="#14b8a6">
                    <LabelList dataKey="count" position="right" fill="#0f172a" fontSize={12} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_10px_22px_rgba(15,23,42,0.07)]">
          <DashboardSectionHeader title="نشاط العيادة" subtitle="المواعيد والزيارات ضمن نطاق العيادة الحالية" />
          {clinicsActivityData.length === 0 ? (
            <EmptyChartState text="لا توجد حركة كافية لعرض نشاط العيادة في الوقت الحالي." />
          ) : (
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={clinicsActivityData}>
                  <XAxis dataKey="name" tick={{ fill: "#334155", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="appointments" name="المواعيد" fill="#0ea5e9" radius={[8, 8, 0, 0]}>
                    <LabelList dataKey="appointments" position="top" fill="#0f172a" fontSize={12} />
                  </Bar>
                  <Bar dataKey="visits" name="الزيارات" fill="#10b981" radius={[8, 8, 0, 0]}>
                    <LabelList dataKey="visits" position="top" fill="#0f172a" fontSize={12} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      <section className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(420px,1fr))] max-[980px]:grid-cols-1">
        <article className="panelCard rounded-2xl border border-slate-200 bg-white shadow-[0_10px_22px_rgba(15,23,42,0.07)]">
          <DashboardSectionHeader title="لقطة اليوم" subtitle="المواعيد اليومية الأهم للمتابعة السريعة" />
          <div className="dashboardCompactList">
            {model.todayAppointments.length === 0 ? (
              <div className="emptyState">لا توجد مواعيد مسجلة لهذا اليوم.</div>
            ) : (
              model.todayAppointments.slice(0, 5).map((item) => <DashboardAppointmentRow key={item.id} item={item} />)
            )}
          </div>
        </article>

        <article className="panelCard rounded-2xl border border-slate-200 bg-white shadow-[0_10px_22px_rgba(15,23,42,0.07)]">
          <DashboardSectionHeader title="المواعيد القادمة" subtitle="الجدولة القادمة داخل نطاق العيادة" />
          <div className="dashboardCompactList">
            {model.upcomingAppointments.length === 0 ? (
              <div className="emptyState">لا توجد مواعيد قادمة حالياً.</div>
            ) : (
              model.upcomingAppointments.slice(0, 5).map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-slate-900">{item.patientName}</strong>
                    <span className="text-xs font-semibold text-slate-600">{item.startTime}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-600">{item.doctorName} • {item.appointmentDate}</div>
                  <div className="mt-1 text-[11px] text-slate-500">{getStatusMeta(item.status).label}</div>
                </div>
              ))
            )}
          </div>
        </article>
      </section>
    </div>
  );
}
