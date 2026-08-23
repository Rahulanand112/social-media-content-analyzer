import type { ExtractionResult } from "@/lib/types";
import { extractPdfText } from "./pdf";
import { extractImageText } from "./ocr";

export const ACCEPTED_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/bmp",
] as const;

export const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export class UnsupportedFileError extends Error {}
export class FileTooLargeError extends Error {}

export function validateFile(file: File): void {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isImage = file.type.startsWith("image/");

  if (!isPdf && !isImage) {
    throw new UnsupportedFileError(
      `"${file.name}" is not a supported file. Upload a PDF or an image (PNG, JPG, WebP, BMP).`,
    );
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new FileTooLargeError(
      `"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
    );
  }
  if (file.size === 0) {
    throw new UnsupportedFileError(`"${file.name}" is empty.`);
  }
}

/** Routes a file to the PDF parser or the OCR engine. */
export async function extractText(
  file: File,
  onProgress?: (fraction: number, label: string) => void,
): Promise<ExtractionResult> {
  validateFile(file);
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  return isPdf ? extractPdfText(file, onProgress) : extractImageText(file, onProgress);
}
