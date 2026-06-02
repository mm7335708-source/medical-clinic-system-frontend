import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { clinicsApi } from "../api/clinicsApi";
import { ActionButtonsGroup, ActionIconButton, ActionIconLink, ActionTextButton } from "../ui/ActionButtons";
import type {
  ClinicFormErrors,
  ClinicFormState,
  ClinicOwnerDraft,
  ClinicOwnerDraftMap,
  ClinicResponseDto,
  ClinicUpsertDto,
} from "../types/clinic";
import { clinicValidationLimits } from "../types/clinic";
import { loadClinicOwnerDrafts, saveClinicOwnerDrafts } from "../utils/clinicOwnerDraftStore";

type OwnerMap = ClinicOwnerDraftMap;

const emptyOwner: ClinicOwnerDraft = {
  ownerName: "",
  ownerPhoneNumber: "",
};

const initialForm: ClinicFormState = {
  clinicName: "",
  address: "",
  city: "",
  phoneNumber: "",
  latitude: 0,
  longitude: 0,
  ...emptyOwner,
};

function toPayload(form: ClinicFormState): ClinicUpsertDto {
  // Backend-supported fields only (current DTO contract).
  return {
    clinicName: form.clinicName.trim(),
    address: form.address.trim(),
    city: form.city.trim(),
    phoneNumber: form.phoneNumber.trim(),
    latitude: form.latitude,
    longitude: form.longitude,
  };
}

function toFormState(clinic: ClinicResponseDto, owners: OwnerMap): ClinicFormState {
  const owner = owners[clinic.id] ?? emptyOwner;
  return {
    clinicName: clinic.clinicName,
    address: clinic.address,
    city: clinic.city,
    phoneNumber: clinic.phoneNumber,
    latitude: clinic.latitude,
    longitude: clinic.longitude,
    ownerName: owner.ownerName,
    ownerPhoneNumber: owner.ownerPhoneNumber,
  };
}

function getOwner(owners: OwnerMap, clinicId: string): ClinicOwnerDraft {
  return owners[clinicId] ?? emptyOwner;
}

function validateClinic(values: ClinicFormState): ClinicFormErrors {
  const errors: ClinicFormErrors = {};

  if (!values.clinicName.trim()) errors.clinicName = "اسم العيادة مطلوب.";
  else if (values.clinicName.trim().length > clinicValidationLimits.clinicName)
    errors.clinicName = `الحد الأقصى ${clinicValidationLimits.clinicName} حرف.`;

  if (!values.address.trim()) errors.address = "العنوان مطلوب.";
  else if (values.address.trim().length > clinicValidationLimits.address)
    errors.address = `الحد الأقصى ${clinicValidationLimits.address} حرف.`;

  if (!values.city.trim()) errors.city = "المدينة مطلوبة.";
  else if (values.city.trim().length > clinicValidationLimits.city)
    errors.city = `الحد الأقصى ${clinicValidationLimits.city} حرف.`;

  if (!values.phoneNumber.trim()) errors.phoneNumber = "رقم الهاتف مطلوب.";
  else if (values.phoneNumber.trim().length > clinicValidationLimits.phoneNumber)
    errors.phoneNumber = `الحد الأقصى ${clinicValidationLimits.phoneNumber} حرف.`;

  if (values.ownerName.trim().length > clinicValidationLimits.ownerName)
    errors.ownerName = `الحد الأقصى ${clinicValidationLimits.ownerName} حرف.`;

  if (values.ownerPhoneNumber.trim().length > clinicValidationLimits.ownerPhoneNumber)
    errors.ownerPhoneNumber = `الحد الأقصى ${clinicValidationLimits.ownerPhoneNumber} حرف.`;

  if (!Number.isFinite(values.latitude)) errors.latitude = "خط العرض غير صالح.";
  if (!Number.isFinite(values.longitude)) errors.longitude = "خط الطول غير صالح.";

  return errors;
}

function formatCoords(latitude: number, longitude: number): string {
  return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
}

export default function ClinicsPage() {
  const [clinics, setClinics] = useState<ClinicResponseDto[]>([]);
  // Frontend-only future fields until OwnerName/OwnerPhoneNumber are added to backend DTOs.
  const [ownersByClinicId, setOwnersByClinicId] = useState<OwnerMap>(() => loadClinicOwnerDrafts());
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [cityFilter, setCityFilter] = useState("all");

  const [viewClinic, setViewClinic] = useState<ClinicResponseDto | null>(null);
  const [editTarget, setEditTarget] = useState<ClinicResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClinicResponseDto | null>(null);
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);

  const [formValues, setFormValues] = useState<ClinicFormState>(initialForm);
  const [formErrors, setFormErrors] = useState<ClinicFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isFormOpen = formMode !== null;

  const cities = useMemo(() => {
    const unique = new Set(clinics.map((clinic) => clinic.city.trim()).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b, "ar"));
  }, [clinics]);

  const filteredClinics = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return clinics.filter((clinic) => {
      if (cityFilter !== "all" && clinic.city !== cityFilter) return false;
      if (!query) return true;
      return (
        clinic.clinicName.toLowerCase().includes(query) ||
        clinic.city.toLowerCase().includes(query) ||
        clinic.address.toLowerCase().includes(query) ||
        clinic.phoneNumber.toLowerCase().includes(query)
      );
    });
  }, [clinics, cityFilter, searchTerm]);

  const ownersCount = useMemo(
    () =>
      clinics.filter((clinic) => {
        const owner = ownersByClinicId[clinic.id];
        return Boolean(owner?.ownerName.trim() || owner?.ownerPhoneNumber.trim());
      }).length,
    [clinics, ownersByClinicId],
  );

  async function loadClinics() {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await clinicsApi.getAll();
      setClinics(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحميل بيانات العيادات.";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadClinics();
  }, []);

  useEffect(() => {
    saveClinicOwnerDrafts(ownersByClinicId);
  }, [ownersByClinicId]);

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function closeFormModal() {
    setFormMode(null);
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
  }

  function openCreateModal() {
    resetMessages();
    setFormMode("create");
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
  }

  function openEditModal(clinic: ClinicResponseDto) {
    resetMessages();
    setFormMode("edit");
    setEditTarget(clinic);
    setFormValues(toFormState(clinic, ownersByClinicId));
    setFormErrors({});
  }

  async function openViewModal(clinicId: string) {
    resetMessages();
    try {
      const details = await clinicsApi.getById(clinicId);
      setViewClinic(details);
    } catch {
      const fallback = clinics.find((clinic) => clinic.id === clinicId) ?? null;
      setViewClinic(fallback);
    }
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    setSuccessMessage(null);

    const errors = validateClinic(formValues);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage("تحقق من الحقول المدخلة قبل الحفظ.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const payload = toPayload(formValues);
      if (editTarget) {
        const updated = await clinicsApi.update(editTarget.id, payload);
        const nextClinic: ClinicResponseDto = updated ?? { ...editTarget, ...payload };

        setClinics((prev) => prev.map((clinic) => (clinic.id === editTarget.id ? nextClinic : clinic)));
        setOwnersByClinicId((prev) => ({
          ...prev,
          [editTarget.id]: {
            ownerName: formValues.ownerName.trim(),
            ownerPhoneNumber: formValues.ownerPhoneNumber.trim(),
          },
        }));
        setSuccessMessage("تم تحديث بيانات العيادة بنجاح.");
      } else {
        const created = await clinicsApi.create(payload);
        const fallbackCreated: ClinicResponseDto = {
          id: `temp-${Date.now()}`,
          ...payload,
        };
        const inserted = created ?? fallbackCreated;

        setClinics((prev) => [inserted, ...prev]);
        setOwnersByClinicId((prev) => ({
          ...prev,
          [inserted.id]: {
            ownerName: formValues.ownerName.trim(),
            ownerPhoneNumber: formValues.ownerPhoneNumber.trim(),
          },
        }));
        setSuccessMessage("تمت إضافة العيادة بنجاح.");
      }

      closeFormModal();
    } catch (error) {
      const message = error instanceof Error ? error.message : "فشل تنفيذ العملية.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await clinicsApi.remove(deleteTarget.id);
      setClinics((prev) => prev.filter((clinic) => clinic.id !== deleteTarget.id));
      setOwnersByClinicId((prev) => {
        const next = { ...prev };
        delete next[deleteTarget.id];
        return next;
      });
      setDeleteTarget(null);
      setSuccessMessage("تم حذف العيادة بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف العيادة.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page pageDataTable pageWide">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">العيادات</div>
          <div className="pageHeaderSub">
            إدارة بيانات العيادات حسب العقد الفعلي الحالي للواجهة الخلفية، مع دعم حقول صاحب العيادة كحقول
            واجهة مستقبلية.
          </div>
        </div>

        <div className="pageHeaderActions">
          <Link className="button buttonSecondary" to="/reports/clinics">
            تقارير العيادات
          </Link>
          <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
            + إضافة عيادة
          </button>
        </div>
      </div>

      <div className="toolbarCard" aria-label="بحث وتصفية">
        <div className="field" role="search">
          <div className="fieldIcon" aria-hidden="true">
            🔎
          </div>
          <input
            className="textInput"
            placeholder="ابحث باسم العيادة أو المدينة أو العنوان أو الهاتف..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        <div className="field">
          <div className="fieldIcon" aria-hidden="true">
            ⛭
          </div>
          <select className="selectInput" value={cityFilter} onChange={(event) => setCityFilter(event.target.value)}>
            <option value="all">كل المدن</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        <button className="button buttonSecondary" type="button" onClick={() => void loadClinics()}>
          تحديث
        </button>
      </div>

      <div className="summaryRow" aria-label="ملخص العيادات">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي العيادات</div>
            <div className="miniStatIcon" aria-hidden="true">
              🏥
            </div>
          </div>
          <div className="miniStatValue">{clinics.length}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">عدد المدن</div>
            <div className="miniStatIcon" aria-hidden="true">
              🏙️
            </div>
          </div>
          <div className="miniStatValue">{cities.length}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">العيادات المعروضة</div>
            <div className="miniStatIcon" aria-hidden="true">
              📋
            </div>
          </div>
          <div className="miniStatValue">{filteredClinics.length}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">بيانات صاحب العيادة</div>
            <div className="miniStatIcon" aria-hidden="true">
              👤
            </div>
          </div>
          <div className="miniStatValue">{ownersCount}</div>
        </div>
      </div>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}
      <div className="alert alertInfo">
        ملاحظة: حقلا <strong>اسم صاحب العيادة</strong> و<strong>رقم صاحب العيادة</strong> حاليًا حقول واجهة
        فقط، وسيتم ربطهما بالباك إند لاحقًا عند توفرهما في الـ DTO.
      </div>

      <div className="panelCard" aria-label="قائمة العيادات">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة العيادات</div>
            <div className="panelSub">البيانات المعروضة مرتبطة بالعقد الفعلي: الاسم، المدينة، العنوان، الهاتف، الموقع.</div>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل بيانات العيادات...</div>
        ) : filteredClinics.length === 0 ? (
          <div className="emptyState">لا توجد عيادات مطابقة لنتائج البحث الحالية.</div>
        ) : (
          <div className="table clinicsTable">
            <div className="tableRow tableHead clinicsTableHead">
              <div>اسم العيادة</div>
              <div>المدينة</div>
              <div>العنوان</div>
              <div>رقم الهاتف</div>
              <div>الموقع</div>
              <div>الإجراءات</div>
            </div>

            {filteredClinics.map((clinic) => (
              <div className="tableRow clinicsTableRow" key={clinic.id}>
                <div className="cellMain">{clinic.clinicName}</div>
                <div className="cellMuted">{clinic.city}</div>
                <div className="cellMuted clinicsAddress">{clinic.address}</div>
                <div className="cellMuted">{clinic.phoneNumber}</div>
                <div className="locationCell">
                  <span className="coordsText">{formatCoords(clinic.latitude, clinic.longitude)}</span>
                  <a
                    className="actionIconButton actionToneView"
                    href={`https://maps.google.com/?q=${clinic.latitude},${clinic.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    title="عرض الموقع"
                    aria-label="عرض الموقع"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 2a7 7 0 0 0-7 7c0 4.8 7 13 7 13s7-8.2 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z" />
                    </svg>
                    <span className="srOnly">عرض الموقع</span>
                  </a>
                </div>
                <div className="actionsCell">
                  <ActionButtonsGroup>
                    <ActionIconLink action="profile" label="التفاصيل" to={`/clinics/${clinic.id}`} />
                    <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(clinic.id)} />
                    <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(clinic)} />
                    <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(clinic)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="roleHint">ستُربط صلاحيات العرض/التعديل/الحذف لاحقًا بحسب أدوار المستخدم عند تفعيل المصادقة.</div>

      {isFormOpen && (
        <div className="modalBackdrop" role="presentation">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج العيادة">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل العيادة" : "إضافة عيادة جديدة"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            <form className="clinicFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock">
                <span>اسم العيادة</span>
                <input
                  value={formValues.clinicName}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, clinicName: event.target.value }))}
                />
                {formErrors.clinicName ? <small>{formErrors.clinicName}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>المدينة</span>
                <input value={formValues.city} onChange={(event) => setFormValues((prev) => ({ ...prev, city: event.target.value }))} />
                {formErrors.city ? <small>{formErrors.city}</small> : null}
              </label>

              <label className="fieldBlock fullWidth">
                <span>العنوان</span>
                <input
                  value={formValues.address}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, address: event.target.value }))}
                />
                {formErrors.address ? <small>{formErrors.address}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>رقم الهاتف</span>
                <input
                  value={formValues.phoneNumber}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, phoneNumber: event.target.value }))}
                />
                {formErrors.phoneNumber ? <small>{formErrors.phoneNumber}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>اسم صاحب العيادة</span>
                <input
                  value={formValues.ownerName}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, ownerName: event.target.value }))}
                  placeholder="حقل واجهة (مستقبلي)"
                />
                {formErrors.ownerName ? <small>{formErrors.ownerName}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>رقم صاحب العيادة</span>
                <input
                  value={formValues.ownerPhoneNumber}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, ownerPhoneNumber: event.target.value }))}
                  placeholder="حقل واجهة (مستقبلي)"
                />
                {formErrors.ownerPhoneNumber ? <small>{formErrors.ownerPhoneNumber}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>خط العرض (Latitude)</span>
                <input
                  type="number"
                  step="any"
                  value={formValues.latitude}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, latitude: Number(event.target.value) }))}
                />
                {formErrors.latitude ? <small>{formErrors.latitude}</small> : null}
              </label>

              <label className="fieldBlock">
                <span>خط الطول (Longitude)</span>
                <input
                  type="number"
                  step="any"
                  value={formValues.longitude}
                  onChange={(event) => setFormValues((prev) => ({ ...prev, longitude: Number(event.target.value) }))}
                />
                {formErrors.longitude ? <small>{formErrors.longitude}</small> : null}
              </label>

              <div className="formActions fullWidth">
                <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                  إلغاء
                </button>
                <ActionTextButton
                  action={editTarget ? "update" : "save"}
                  type="submit"
                  disabled={isSubmitting}
                  loading={isSubmitting}
                  loadingLabel="جاري الحفظ..."
                  label={editTarget ? "حفظ التعديلات" : "إنشاء العيادة"}
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {viewClinic && (
        <div className="modalBackdrop" role="presentation">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="تفاصيل العيادة">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل العيادة</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewClinic(null)}>
                إغلاق
              </button>
            </div>

            <div className="detailsList">
              <div>
                <strong>اسم العيادة:</strong> {viewClinic.clinicName}
              </div>
              <div>
                <strong>المدينة:</strong> {viewClinic.city}
              </div>
              <div>
                <strong>العنوان:</strong> {viewClinic.address}
              </div>
              <div>
                <strong>رقم الهاتف:</strong> {viewClinic.phoneNumber}
              </div>
              <div>
                <strong>اسم صاحب العيادة:</strong> {getOwner(ownersByClinicId, viewClinic.id).ownerName || "—"}
              </div>
              <div>
                <strong>رقم صاحب العيادة:</strong> {getOwner(ownersByClinicId, viewClinic.id).ownerPhoneNumber || "—"}
              </div>
              <div>
                <strong>الإحداثيات:</strong> {formatCoords(viewClinic.latitude, viewClinic.longitude)}
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modalBackdrop" role="presentation">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف العيادة">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف العيادة</div>
            </div>
            <p className="pageHeaderSub">
              هل أنت متأكد من حذف العيادة <strong>{deleteTarget.clinicName}</strong>؟
            </p>
            <div className="formActions">
              <button className="button buttonSecondary" type="button" onClick={() => setDeleteTarget(null)}>
                إلغاء
              </button>
              <ActionTextButton
                action="delete"
                onClick={() => void confirmDelete()}
                disabled={isSubmitting}
                loading={isSubmitting}
                loadingLabel="جاري الحذف..."
                label="تأكيد الحذف"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
