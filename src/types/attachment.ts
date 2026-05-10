export type AttachmentItem = {
  id: string;
  fileName: string;
  fileType: "pdf" | "image" | "doc" | "other";
  fileSize: string;
  uploadedAt: string;
  uploadedBy?: string;
  description?: string;
  source?: "demo" | "api";
};

