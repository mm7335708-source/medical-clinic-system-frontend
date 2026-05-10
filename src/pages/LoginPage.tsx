import { useMemo, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import BrandMark from "../components/common/BrandMark";
import { BRANDING } from "../config/branding";
import { useAuth } from "../auth/AuthContext";

type LoginFormState = {
  userNameOrEmail: string;
  password: string;
  rememberMe: boolean;
};

type LocationState = {
  from?: {
    pathname?: string;
  };
};

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();

  const [values, setValues] = useState<LoginFormState>({
    userNameOrEmail: "",
    password: "",
    rememberMe: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const returnPath = useMemo(() => {
    const state = location.state as LocationState | null;
    return state?.from?.pathname || "/dashboard";
  }, [location.state]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);
    setInfoMessage(null);

    const userNameOrEmail = values.userNameOrEmail.trim();
    const password = values.password.trim();
    if (!userNameOrEmail || !password) {
      setErrorMessage("يرجى إدخال اسم المستخدم/البريد وكلمة المرور.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signIn(
        {
          UserNameOrEmail: userNameOrEmail,
          Password: values.password,
        },
        values.rememberMe,
      );
      if (result.isDemo) {
        setInfoMessage("تم تسجيل الدخول بوضع تجريبي لعدم توفر الخادم حاليًا.");
      }
      navigate(returnPath, { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تسجيل الدخول.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="loginPage" lang="ar">
      <section className="loginVisualPanel">
        <div className="loginVisualInner">
          <div className="loginBrandHead">
            <BrandMark size="lg" />
            <div>
              <h1>{BRANDING.productNameAr}</h1>
              <p>{BRANDING.productNameEn}</p>
            </div>
          </div>
          <p className="loginSubtitle">{BRANDING.subtitleAr}</p>

          <div className="loginHighlights">
            <div className="loginHighlightCard">
              <strong>تشغيل يومي منظم</strong>
              <span>لوحة تشغيل موحدة للمواعيد والزيارات والمهام التشغيلية.</span>
            </div>
            <div className="loginHighlightCard">
              <strong>تقارير جاهزة للإدارة</strong>
              <span>عرض مؤشرات الأداء وقابلية طباعة تقارير تشغيلية احترافية.</span>
            </div>
            <div className="loginHighlightCard">
              <strong>واجهة عربية RTL</strong>
              <span>تجربة مهنية مهيأة لفرق العيادات والمراكز الطبية.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="loginFormPanel">
        <div className="loginCard">
          <div className="loginCardHeader">
            <h2>تسجيل الدخول</h2>
            <p>الدخول إلى حساب الطاقم الداخلي للعيادة</p>
          </div>

          {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}
          {infoMessage ? <div className="alert alertInfo">{infoMessage}</div> : null}

          <form className="loginForm" onSubmit={handleSubmit}>
            <label className="fieldBlock">
              <span>اسم المستخدم أو البريد الإلكتروني</span>
              <input
                type="text"
                value={values.userNameOrEmail}
                onChange={(event) => setValues((prev) => ({ ...prev, userNameOrEmail: event.target.value }))}
                placeholder="أدخل اسم المستخدم أو البريد الإلكتروني"
                autoComplete="username"
              />
            </label>

            <label className="fieldBlock">
              <span>كلمة المرور</span>
              <input
                type="password"
                value={values.password}
                onChange={(event) => setValues((prev) => ({ ...prev, password: event.target.value }))}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </label>

            <div className="loginOptionsRow">
              <label className="loginRemember">
                <input
                  type="checkbox"
                  checked={values.rememberMe}
                  onChange={(event) => setValues((prev) => ({ ...prev, rememberMe: event.target.checked }))}
                />
                <span>تذكرني على هذا الجهاز</span>
              </label>
              <button className="loginTextLink" type="button" disabled>
                نسيت كلمة المرور؟
              </button>
            </div>

            <button className="button buttonPrimary loginSubmitButton" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "جاري تسجيل الدخول..." : "دخول إلى النظام"}
            </button>
          </form>

          <div className="loginCardFooter">
            <span>هذا الدخول مخصص للطواقم الداخلية (إدارة/استقبال/أطباء).</span>
            <span>نطاق التشغيل: مؤسسة/عيادة واحدة</span>
          </div>
        </div>
      </section>
    </div>
  );
}
