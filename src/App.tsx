import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { BarChart3, Building2, CalendarCheck, CalendarClock, ClipboardPlus, GraduationCap, LayoutDashboard, Stethoscope, UserCircle, UserCog, UsersRound, type LucideIcon } from "lucide-react";
import AppFooter from "./components/common/AppFooter";
import BrandMark from "./components/common/BrandMark";
import { BRANDING } from "./config/branding";
import { useAuth } from "./auth/AuthContext";

type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  roles?: string[];
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    title: "عمليات اليوم",
    items: [
      { to: "/dashboard", label: "لوحة التشغيل", end: true, icon: LayoutDashboard },
      { to: "/appointments", label: "المواعيد", icon: CalendarCheck },
      { to: "/patient-visits", label: "زيارات المرضى", icon: ClipboardPlus },
    ],
  },
  {
    title: "البيانات الطبية",
    items: [
      { to: "/patients", label: "المرضى", icon: UsersRound },
      { to: "/doctors", label: "الأطباء", icon: Stethoscope },
      { to: "/doctor-schedules", label: "جداول الدوام", icon: CalendarClock },
      { to: "/clinics", label: "العيادات", icon: Building2 },
      { to: "/specialties", label: "الاختصاصات", icon: GraduationCap },
    ],
  },
  {
    title: "الإدارة",
    items: [
      { to: "/users", label: "المستخدمون", icon: UserCog },
      { to: "/reports", label: "التقارير", icon: BarChart3 },
    ],
  },
  {
    title: "الحساب",
    items: [{ to: "/profile", label: "ملفي الشخصي", icon: UserCircle }],
  },
];

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session, signOut } = useAuth();
  const clinicScopeName = String(import.meta.env.VITE_CLINIC_SCOPE_NAME ?? "").trim() || "العيادة الحالية";
  const userRole = String(import.meta.env.VITE_USER_ROLE ?? "clinic_staff").trim().toLowerCase();
  const roleLabel =
    userRole === "doctor"
      ? "طبيب"
      : userRole === "receptionist"
        ? "الاستقبال"
        : userRole === "admin"
          ? "مدير العيادة"
          : "طاقم العيادة";

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const currentRoleKey = userRole === "admin" || userRole === "receptionist" || userRole === "doctor" ? userRole : "clinic_staff";
  const accountName = session?.user.fullName || "مستخدم النظام";
  const accountRole = session?.user.roleName || roleLabel;
  const accountEmail = session?.user.email || "user@clinic.local";

  const accountInitials = useMemo(() => {
    const parts = accountName.split(" ").filter(Boolean);
    const first = parts[0]?.charAt(0) ?? "م";
    const second = parts[1]?.charAt(0) ?? "";
    return `${first}${second}`.toUpperCase();
  }, [accountName]);

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.includes(currentRoleKey)),
    }))
    .filter((group) => group.items.length > 0);

  useEffect(() => {
    document.body.classList.toggle("sidebarOpen", isSidebarOpen);
    return () => document.body.classList.remove("sidebarOpen");
  }, [isSidebarOpen]);

  useEffect(() => {
    function handleResize() {
      if (window.innerWidth > 1024) {
        setIsSidebarOpen(false);
      }
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    setIsAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!accountMenuRef.current) return;
      if (!accountMenuRef.current.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsAccountMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function closeSidebar() {
    setIsSidebarOpen(false);
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="appShell" lang="ar">
      <div className={`sidebarBackdrop ${isSidebarOpen ? "sidebarBackdropVisible" : ""}`} onClick={closeSidebar} aria-hidden="true" />
      <aside className={`sidebar ${isSidebarOpen ? "sidebarOpen" : ""}`} aria-label="التنقل الرئيسي">
        <div className="sidebarHeader">
          <div className="brand">
            <BrandMark size="md" />
            <div className="brandText">
              <div className="brandTitle">{BRANDING.productNameAr}</div>
              <div className="brandSub">{BRANDING.productNameEn}</div>
            </div>
          </div>
        </div>

        <nav className="sidebarNav" aria-label="التنقل">
          {visibleGroups.map((group) => (
            <div key={group.title} className="navGroup">
              <div className="navGroupTitle">{group.title}</div>
              <div className="navGroupItems">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={closeSidebar}
                    className={({ isActive }) => (isActive ? "navLink navLinkActive" : "navLink")}
                  >
                    <item.icon className="navLinkIcon" aria-hidden="true" />
                    <span className="navLinkText">{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebarFooter">
          <div className="sidebarMeta">
            <div className="metaTitle">نطاق العمل: {clinicScopeName}</div>
            <div className="metaSub">الدور الحالي: {roleLabel} - نمط التشغيل الداخلي للعيادة</div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topHeader">
          <div className="topHeaderLeft">
            <button className="menuToggle noPrint" type="button" onClick={() => setIsSidebarOpen((prev) => !prev)} aria-label="فتح القائمة">
              <span />
              <span />
              <span />
            </button>
            <div>
              <div className="pageTitle">{BRANDING.productNameAr}</div>
              <div className="pageSubtitle">{BRANDING.subtitleAr}</div>
            </div>
          </div>

          <div className="topHeaderRight">
            <div className="headerChip" title="وضع المنتج">
              نمط تشغيل العيادة
            </div>
            <div className="accountMenu" ref={accountMenuRef}>
              <button
                className={`accountTrigger ${isAccountMenuOpen ? "accountTriggerOpen" : ""}`}
                type="button"
                onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                aria-expanded={isAccountMenuOpen}
                aria-haspopup="menu"
                aria-label="قائمة الحساب"
                title="الحساب"
              >
                <span className="accountTriggerAvatar" aria-hidden="true">
                  {accountInitials}
                </span>
                <span className="accountTriggerMeta">
                  <strong>{accountName}</strong>
                  <small>{accountRole}</small>
                </span>
                <span className="accountTriggerChevron" aria-hidden="true">▾</span>
              </button>

              {isAccountMenuOpen ? (
                <div className="accountPopover" role="menu" aria-label="خيارات الحساب">
                  <div className="accountPopoverHead">
                    <div className="accountPopoverAvatar" aria-hidden="true">
                      {accountInitials}
                    </div>
                    <div className="accountPopoverInfo">
                      <strong>{accountName}</strong>
                      <span>{accountEmail}</span>
                      <small>جلسة تشغيل داخلية نشطة</small>
                    </div>
                  </div>
                  <div className="accountPopoverDivider" />
                  <NavLink to="/profile" className="accountMenuItem" role="menuitem">
                    الذهاب إلى الملف الشخصي
                  </NavLink>
                  <button className="accountMenuItem accountMenuItemDanger" type="button" onClick={() => void handleLogout()} role="menuitem">
                    {isLoggingOut ? "جاري تسجيل الخروج..." : "تسجيل الخروج"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <section className="content">
          <div className="contentInner">
            <Outlet />
          </div>
        </section>

        <AppFooter />
      </main>
    </div>
  );
}

export default App;


