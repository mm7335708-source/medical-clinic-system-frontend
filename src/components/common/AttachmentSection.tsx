import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ActionButtonsGroup, ActionIconButton } from "../../ui/ActionButtons";
import type { AttachmentItem } from "../../types/attachment";

export type AttachmentSeedItem = AttachmentItem;

type AttachmentSectionProps = {
  title?: string;
  subtitle?: string;
  futureHint?: string;
  emptyLabel?: string;
  initialItems?: AttachmentSeedItem[];
  uploadHint?: string;
  entityLabel?: string;
  acceptedTypesText?: string;
  onItemsChange?: (items: AttachmentSeedItem[]) => void;
};

function getTypeLabel(type: AttachmentSeedItem["fileType"]): string {
  if (type === "pdf") return "PDF";
  if (type === "image") return "صورة";
  if (type === "doc") return "مستند";
  return "ملف";
}

function getTypeIcon(type: AttachmentSeedItem["fileType"]): string {
  if (type === "pdf") return "📄";
  if (type === "image") return "🖼️";
  if (type === "doc") return "🗂️";
  return "📎";
}

function detectFileType(fileName: string): AttachmentSeedItem["fileType"] {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (extension === "pdf") return "pdf";
  if (extension === "png" || extension === "jpg" || extension === "jpeg" || extension === "webp") return "image";
  if (extension === "doc" || extension === "docx" || extension === "txt") return "doc";
  return "other";
}

function bytesToReadable(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function getTodayDateOnly(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AttachmentSection({
  title = "المرفقات",
  subtitle = "ملفات داعمة مرتبطة بالسجل الطبي الحالي.",
  futureHint = "واجهة المرفقات جاهزة للربط لاحقًا مع خدمات الرفع/التنزيل/المعاينة في الخلفية.",
  emptyLabel = "لا توجد مرفقات حالياً.",
  initialItems = [],
  uploadHint = "اسحب الملفات هنا أو اختر ملفًا من جهازك (وضع واجهة تجريبية).",
  entityLabel = "السجل",
  acceptedTypesText = "PDF, JPG, PNG, DOCX",
  onItemsChange,
}: AttachmentSectionProps) {
  const [items, setItems] = useState<AttachmentSeedItem[]>(initialItems);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => (a.uploadedAt === b.uploadedAt ? (a.fileName > b.fileName ? 1 : -1) : a.uploadedAt > b.uploadedAt ? -1 : 1)),
    [items],
  );

  const demoCount = sortedItems.filter((item) => item.source !== "api").length;

  function addMockItem(fileName: string, size?: number) {
    const normalizedFileName = fileName.trim();
    if (!normalizedFileName) return;
    const next: AttachmentSeedItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: normalizedFileName,
      fileType: detectFileType(normalizedFileName),
      fileSize: typeof size === "number" ? bytesToReadable(size) : "—",
      uploadedAt: getTodayDateOnly(),
      uploadedBy: "طاقم العيادة",
      description: `ملف مرفق ضمن ${entityLabel}.`,
      source: "demo",
    };
    setItems((prev) => {
      const nextItems = [next, ...prev];
      onItemsChange?.(nextItems);
      return nextItems;
    });
    setNotice("تمت إضافة الملف بصيغة تجريبية. سيتم ربط الرفع الحقيقي لاحقًا.");
  }

  function removeItem(id: string) {
    setItems((prev) => {
      const nextItems = prev.filter((item) => item.id !== id);
      onItemsChange?.(nextItems);
      return nextItems;
    });
    setNotice("تمت إزالة المرفق من العرض الحالي.");
  }

  function handlePreview(item: AttachmentSeedItem) {
    setNotice(`معاينة: ${item.fileName} (وضع واجهة تجريبية).`);
  }

  function handleDownload(item: AttachmentSeedItem) {
    setNotice(`تنزيل: ${item.fileName} (سيتم ربط خدمة التنزيل الفعلية لاحقًا).`);
  }

  function handleLocalFilePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    addMockItem(file.name, file.size);
    event.target.value = "";
  }

  return (
    <section className="panelCard attachmentCard">
      <div className="panelHeader">
        <div>
          <div className="panelTitle">{title}</div>
          <div className="panelSub">{subtitle}</div>
        </div>
        <div className="attachmentHeaderBadges">
          <span className="badge badgeNeutral">عدد الملفات: {sortedItems.length}</span>
          {demoCount > 0 ? <span className="badge badgeInfo">بيانات تجريبية</span> : null}
        </div>
      </div>

      <div className="attachmentDropZone noPrint">
        <div className="attachmentDropTitle">إضافة مرفق جديد</div>
        <div className="attachmentDropSub">{uploadHint}</div>
        <div className="attachmentAcceptTypes">الأنواع المدعومة: {acceptedTypesText}</div>
        <div className="attachmentMockUpload">
          <input
            className="textInput"
            placeholder="مثال: تقرير-تحليل-دم.pdf"
            value={selectedFileName}
            onChange={(event) => setSelectedFileName(event.target.value)}
          />
          <button
            type="button"
            className="button buttonPrimary"
            onClick={() => {
              addMockItem(selectedFileName);
              setSelectedFileName("");
            }}
          >
            + إضافة اسم ملف
          </button>
          <input ref={fileInputRef} type="file" className="attachmentHiddenInput" onChange={handleLocalFilePick} />
          <button type="button" className="button buttonSecondary" onClick={() => fileInputRef.current?.click()}>
            اختيار ملف من الجهاز
          </button>
        </div>
      </div>

      {sortedItems.length === 0 ? (
        <div className="emptyState emptyStateAttachment">
          <div className="emptyStateTitle">{emptyLabel}</div>
          <div className="emptyStateSub">يمكنك بدء إضافة ملفات طبية لـ {entityLabel} عبر منطقة الرفع أعلاه.</div>
        </div>
      ) : (
        <div className="attachmentListGrid">
          {sortedItems.map((item) => (
            <article key={item.id} className="attachmentItemCard">
              <div className="attachmentItemTop">
                <div className="attachmentTypeIcon" aria-hidden="true">
                  {getTypeIcon(item.fileType)}
                </div>
                <div className="attachmentMain">
                  <div className="attachmentName" title={item.fileName}>
                    {item.fileName}
                  </div>
                  <div className="attachmentMeta">
                    <span className="badge badgeNeutral">{getTypeLabel(item.fileType)}</span>
                    <span>{item.fileSize}</span>
                    <span className="dateCell">{item.uploadedAt}</span>
                  </div>
                </div>
              </div>

              <div className="attachmentItemNotes">{item.description || `ملف مرتبط بـ ${entityLabel}.`}</div>

              <div className="attachmentItemFooter">
                <div className="attachmentUploadedBy">{item.uploadedBy ? `أضيف بواسطة: ${item.uploadedBy}` : "مصدر الملف: غير محدد"}</div>
                <div className="attachmentActions noPrint">
                  <ActionButtonsGroup>
                    <ActionIconButton action="view" label="معاينة" title="معاينة المرفق" onClick={() => handlePreview(item)} />
                    <ActionIconButton action="download" label="تنزيل" title="تنزيل المرفق" onClick={() => handleDownload(item)} />
                    <ActionIconButton action="delete" label="إزالة" title="إزالة المرفق" onClick={() => removeItem(item.id)} />
                  </ActionButtonsGroup>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {notice ? <div className="alert alertInfo noPrint">{notice}</div> : null}
      <div className="alert alertInfo">{futureHint}</div>
    </section>
  );
}
