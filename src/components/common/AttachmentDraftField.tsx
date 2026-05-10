import { useRef, useState, type ChangeEvent } from "react";
import type { AttachmentItem } from "../../types/attachment";
import { ActionButtonsGroup, ActionIconButton } from "../../ui/ActionButtons";

type AttachmentDraftFieldProps = {
  title: string;
  subtitle: string;
  items: AttachmentItem[];
  onChange: (items: AttachmentItem[]) => void;
};

function getTodayDateOnly(): string {
  return new Date().toISOString().slice(0, 10);
}

function detectFileType(fileName: string): AttachmentItem["fileType"] {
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

function getTypeLabel(type: AttachmentItem["fileType"]): string {
  if (type === "pdf") return "PDF";
  if (type === "image") return "صورة";
  if (type === "doc") return "مستند";
  return "ملف";
}

export default function AttachmentDraftField({ title, subtitle, items, onChange }: AttachmentDraftFieldProps) {
  const [fileName, setFileName] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function addItem(name: string, fileSize?: number) {
    const normalized = name.trim();
    if (!normalized) return;
    const next: AttachmentItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: normalized,
      fileType: detectFileType(normalized),
      fileSize: typeof fileSize === "number" ? bytesToReadable(fileSize) : "—",
      uploadedAt: getTodayDateOnly(),
      uploadedBy: "طاقم العيادة",
      description: "مرفق أولي قيد الحفظ مع السجل.",
      source: "demo",
    };
    onChange([next, ...items]);
    setNotice("تمت إضافة المرفق ضمن النموذج الحالي.");
  }

  function removeItem(id: string) {
    onChange(items.filter((item) => item.id !== id));
  }

  function handlePickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    addItem(file.name, file.size);
    event.target.value = "";
  }

  return (
    <section className="attachmentDraftField fullWidth noPrint">
      <div className="visitFormSectionTitle fullWidth">{title}</div>
      <div className="attachmentDraftSub">{subtitle}</div>

      <div className="attachmentDraftActions">
        <input
          className="textInput"
          placeholder="مثال: تقرير-تحليل-دم.pdf"
          value={fileName}
          onChange={(event) => setFileName(event.target.value)}
        />
        <button
          type="button"
          className="button buttonSecondary"
          onClick={() => {
            addItem(fileName);
            setFileName("");
          }}
        >
          + إضافة اسم ملف
        </button>
        <input ref={fileInputRef} className="attachmentHiddenInput" type="file" onChange={handlePickFile} />
        <button type="button" className="button buttonSecondary" onClick={() => fileInputRef.current?.click()}>
          اختيار ملف
        </button>
      </div>

      {items.length === 0 ? (
        <div className="emptyState">لا توجد مرفقات مضافة داخل هذا النموذج حتى الآن.</div>
      ) : (
        <div className="attachmentDraftList">
          {items.map((item) => (
            <div key={item.id} className="attachmentDraftItem">
              <div className="attachmentDraftMain">
                <strong>{item.fileName}</strong>
                <span>{getTypeLabel(item.fileType)}</span>
                <span>{item.fileSize}</span>
                <span className="dateCell">{item.uploadedAt}</span>
              </div>
              <ActionButtonsGroup>
                <ActionIconButton action="view" label="معاينة" title="معاينة المرفق (واجهة)" />
                <ActionIconButton action="delete" label="حذف" title="إزالة المرفق" onClick={() => removeItem(item.id)} />
              </ActionButtonsGroup>
            </div>
          ))}
        </div>
      )}

      {notice ? <div className="alert alertInfo">{notice}</div> : null}
    </section>
  );
}

