import { type FormEvent, useEffect, useMemo, useState } from "react";
import { specialtiesApi } from "../api/specialtiesApi";
import { ActionButtonsGroup, ActionIconButton, ActionTextButton } from "../ui/ActionButtons";
import type {
  SpecialtyFormErrors,
  SpecialtyFormState,
  SpecialtyResponseDto,
  SpecialtyUpsertDto,
} from "../types/specialty";
import { specialtyValidationLimits } from "../types/specialty";

const initialForm: SpecialtyFormState = {
  name: "",
  description: "",
};

function toPayload(values: SpecialtyFormState): SpecialtyUpsertDto {
  return {
    name: values.name.trim(),
    description: values.description?.trim() || "",
  };
}

function toForm(specialty: SpecialtyResponseDto): SpecialtyFormState {
  return {
    name: specialty.name,
    description: specialty.description || "",
  };
}

function validateSpecialty(values: SpecialtyFormState): SpecialtyFormErrors {
  const errors: SpecialtyFormErrors = {};
  if (!values.name.trim()) errors.name = "اسم الاختصاص مطلوب.";
  else if (values.name.trim().length > specialtyValidationLimits.name)
    errors.name = `الحد الأقصى ${specialtyValidationLimits.name} حرف.`;

  if ((values.description ?? "").trim().length > specialtyValidationLimits.description)
    errors.description = `الحد الأقصى ${specialtyValidationLimits.description} حرف.`;

  return errors;
}

export default function SpecialtiesPage() {
  const [specialties, setSpecialties] = useState<SpecialtyResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const [searchName, setSearchName] = useState("");
  const [searchDescription, setSearchDescription] = useState("");

  const [viewTarget, setViewTarget] = useState<SpecialtyResponseDto | null>(null);
  const [editTarget, setEditTarget] = useState<SpecialtyResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SpecialtyResponseDto | null>(null);
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [formValues, setFormValues] = useState<SpecialtyFormState>(initialForm);
  const [formErrors, setFormErrors] = useState<SpecialtyFormErrors>({});

  const isFormOpen = formMode !== null;
  const hasActiveFilters = searchName.trim().length > 0 || searchDescription.trim().length > 0;
  const activeFiltersCount = Number(searchName.trim().length > 0) + Number(searchDescription.trim().length > 0);

  const filteredSpecialties = useMemo(() => {
    const qName = searchName.trim().toLowerCase();
    const qDescription = searchDescription.trim().toLowerCase();
    return specialties.filter((item) => {
      const matchesName = qName ? item.name.toLowerCase().includes(qName) : true;
      const matchesDescription = qDescription
        ? (item.description || "").toLowerCase().includes(qDescription)
        : true;
      return matchesName && matchesDescription;
    });
  }, [specialties, searchName, searchDescription]);

  const withDescriptionCount = useMemo(
    () => specialties.filter((item) => Boolean(item.description?.trim())).length,
    [specialties],
  );

  const withoutDescriptionCount = specialties.length - withDescriptionCount;

  async function loadSpecialties() {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await specialtiesApi.getAll();
      setSpecialties(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحميل بيانات الاختصاصات.";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadSpecialties();
  }, []);

  function resetFilters() {
    setSearchName("");
    setSearchDescription("");
  }

  function resetMessages() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function openCreateModal() {
    resetMessages();
    setFormNotice(null);
    setFormMode("create");
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
  }

  function openEditModal(item: SpecialtyResponseDto) {
    resetMessages();
    setFormNotice(null);
    setFormMode("edit");
    setEditTarget(item);
    setFormValues(toForm(item));
    setFormErrors({});
  }

  function closeFormModal() {
    setFormMode(null);
    setEditTarget(null);
    setFormValues(initialForm);
    setFormErrors({});
    setFormNotice(null);
  }

  async function openViewModal(id: string) {
    try {
      const full = await specialtiesApi.getById(id);
      setViewTarget(full);
    } catch {
      const fallback = specialties.find((item) => item.id === id) ?? null;
      setViewTarget(fallback);
    }
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    const errors = validateSpecialty(formValues);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormNotice("تحقق من الحقول المطلوبة قبل الحفظ.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setFormNotice(null);
    try {
      const payload = toPayload(formValues);
      if (editTarget) {
        const updated = await specialtiesApi.update(editTarget.id, payload);
        const fallbackUpdated: SpecialtyResponseDto = {
          ...editTarget,
          ...payload,
          description: payload.description ?? "",
        };
        setSpecialties((prev) => prev.map((item) => (item.id === editTarget.id ? updated ?? fallbackUpdated : item)));
        setSuccessMessage("تم تحديث الاختصاص بنجاح.");
      } else {
        const created = await specialtiesApi.create(payload);
        const fallbackCreated: SpecialtyResponseDto = {
          id: `temp-${Date.now()}`,
          name: payload.name,
          description: payload.description ?? "",
        };
        setSpecialties((prev) => [created ?? fallbackCreated, ...prev]);
        setSuccessMessage("تمت إضافة الاختصاص بنجاح.");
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
      await specialtiesApi.remove(deleteTarget.id);
      setSpecialties((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setSuccessMessage("تم حذف الاختصاص بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف الاختصاص.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page pageDataTable pageWide">
      <div className="pageHeader">
        <div>
          <div className="pageHeaderTitle">الاختصاصات</div>
          <div className="pageHeaderSub">إدارة الاختصاصات الطبية ضمن عقد بسيط وواضح: الاسم والوصف فقط.</div>
        </div>
        <div className="pageHeaderActions">
          <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
            + إضافة اختصاص
          </button>
        </div>
      </div>

      <div className={`toolbarCard ${hasActiveFilters ? "toolbarCardActive" : ""}`} aria-label="بحث وتصفية الاختصاصات">
        <div className="field">
          <div className="fieldIcon">🔎</div>
          <input
            className="textInput"
            placeholder="ابحث باسم الاختصاص..."
            value={searchName}
            onChange={(event) => setSearchName(event.target.value)}
          />
        </div>

        <div className="field">
          <div className="fieldIcon">📝</div>
          <input
            className="textInput"
            placeholder="ابحث في الوصف..."
            value={searchDescription}
            onChange={(event) => setSearchDescription(event.target.value)}
          />
        </div>

        <button className="button buttonSecondary" type="button" onClick={() => void loadSpecialties()}>
          تحديث
        </button>

        {hasActiveFilters ? (
          <>
            <div className="toolbarTag">فلاتر مفعلة: {activeFiltersCount}</div>
            <button className="button buttonSecondary" type="button" onClick={resetFilters}>
              إعادة ضبط الفلاتر
            </button>
          </>
        ) : null}
      </div>

      <div className="summaryRow" aria-label="ملخص الاختصاصات">
        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">إجمالي الاختصاصات</div>
            <div className="miniStatIcon">🩺</div>
          </div>
          <div className="miniStatValue">{specialties.length}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">النتائج الحالية</div>
            <div className="miniStatIcon">📋</div>
          </div>
          <div className="miniStatValue">{filteredSpecialties.length}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">تحتوي وصف</div>
            <div className="miniStatIcon">✅</div>
          </div>
          <div className="miniStatValue">{withDescriptionCount}</div>
        </div>

        <div className="miniStat">
          <div className="miniStatTop">
            <div className="miniStatLabel">بدون وصف</div>
            <div className="miniStatIcon">—</div>
          </div>
          <div className="miniStatValue">{withoutDescriptionCount}</div>
        </div>
      </div>

      {successMessage ? <div className="alert alertSuccess">{successMessage}</div> : null}
      {errorMessage ? <div className="alert alertError">{errorMessage}</div> : null}

      <div className="panelCard specialtiesPanelCard">
        <div className="panelHeader">
          <div>
            <div className="panelTitle">قائمة الاختصاصات</div>
            <div className="panelSub">المعروض هنا مطابق للعقد الحالي: الاسم + الوصف.</div>
          </div>
        </div>

        {isLoading ? (
          <div className="emptyState">جاري تحميل بيانات الاختصاصات...</div>
        ) : filteredSpecialties.length === 0 ? (
          <div className="emptyState emptyStateActions">
            <div className="emptyStateTitle">لا توجد اختصاصات مطابقة للبحث الحالي.</div>
            <div className="emptyStateSub">ابدأ بإضافة اختصاص جديد أو قم بإعادة ضبط الفلاتر.</div>
            <div className="formActions">
              <button className="button buttonPrimary" type="button" onClick={openCreateModal}>
                + إضافة اختصاص
              </button>
              <button className="button buttonSecondary" type="button" onClick={resetFilters}>
                إعادة ضبط الفلاتر
              </button>
            </div>
          </div>
        ) : (
          <div className="table specialtiesTable">
            <div className="tableRow tableHead specialtiesTableHead">
              <div>اسم الاختصاص</div>
              <div>الوصف</div>
              <div>الإجراءات</div>
            </div>
            {filteredSpecialties.map((item) => (
              <div className="tableRow specialtiesTableRow" key={item.id}>
                <div className="cellMain">{item.name}</div>
                <div className="cellMuted specialtiesDescription">{item.description || "—"}</div>
                <div className="actionsCell">
                  <ActionButtonsGroup>
                    <ActionIconButton action="view" label="عرض" onClick={() => void openViewModal(item.id)} />
                    <ActionIconButton action="edit" label="تعديل" onClick={() => openEditModal(item)} />
                    <ActionIconButton action="delete" label="حذف" onClick={() => setDeleteTarget(item)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isFormOpen && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="نموذج الاختصاص">
            <div className="modalHeader">
              <div className="panelTitle">{editTarget ? "تعديل الاختصاص" : "إضافة اختصاص جديد"}</div>
              <button className="button buttonSecondary" type="button" onClick={closeFormModal}>
                إغلاق
              </button>
            </div>

            {formNotice ? <div className="alert alertWarning formNote">{formNotice}</div> : null}

            <form className="clinicFormGrid specialtyFormGrid" onSubmit={submitForm}>
              <label className="fieldBlock fullWidth">
                <span>اسم الاختصاص</span>
                <input
                  value={formValues.name}
                  onChange={(event) => {
                    setFormValues((prev) => ({ ...prev, name: event.target.value }));
                    if (formNotice) setFormNotice(null);
                  }}
                />
                <div className="fieldMeta">
                  <span>{formErrors.name ? formErrors.name : " "}</span>
                  <span className="counterText">
                    {formValues.name.length}/{specialtyValidationLimits.name}
                  </span>
                </div>
              </label>

              <label className="fieldBlock fullWidth">
                <span>الوصف (اختياري)</span>
                <textarea
                  value={formValues.description}
                  onChange={(event) => {
                    setFormValues((prev) => ({ ...prev, description: event.target.value }));
                    if (formNotice) setFormNotice(null);
                  }}
                  rows={4}
                />
                <div className="fieldMeta">
                  <span>{formErrors.description ? formErrors.description : " "}</span>
                  <span className="counterText">
                    {(formValues.description ?? "").length}/{specialtyValidationLimits.description}
                  </span>
                </div>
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
                  label={editTarget ? "حفظ التعديلات" : "إنشاء الاختصاص"}
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {viewTarget && (
        <div className="modalBackdrop">
          <div className="modalCard" role="dialog" aria-modal="true" aria-label="تفاصيل الاختصاص">
            <div className="modalHeader">
              <div className="panelTitle">تفاصيل الاختصاص</div>
              <button className="button buttonSecondary" type="button" onClick={() => setViewTarget(null)}>
                إغلاق
              </button>
            </div>
            <div className="detailsList">
              <div>
                <strong>الاسم:</strong> {viewTarget.name}
              </div>
              <div>
                <strong>الوصف:</strong> {viewTarget.description || "—"}
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modalBackdrop">
          <div className="modalCard modalCardCompact" role="dialog" aria-modal="true" aria-label="تأكيد حذف الاختصاص">
            <div className="modalHeader">
              <div className="panelTitle">تأكيد حذف الاختصاص</div>
            </div>
            <p className="pageHeaderSub">
              هل تريد حذف الاختصاص <strong>{deleteTarget.name}</strong>؟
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
