import type { ContentStatus, ContentType } from "@/lib/types";
import type { MessageId, TFunction } from "./t";

export const CONTENT_TYPE_LABEL_KEYS = {
  video: "contentType.videoLabel",
  image_gallery: "contentType.galleryLabel",
  vr360: "contentType.vr360Label",
  document: "contentType.documentLabel",
} as const satisfies Record<ContentType, MessageId>;

export type ContentFilterLabelKey =
  | "home.filter.allLabel"
  | (typeof CONTENT_TYPE_LABEL_KEYS)[ContentType];

export interface ContentFilterOption {
  value: ContentType | "";
  labelKey: ContentFilterLabelKey;
}

export const CONTENT_TYPES: ContentFilterOption[] = [
  { value: "", labelKey: "home.filter.allLabel" },
  { value: "video", labelKey: CONTENT_TYPE_LABEL_KEYS.video },
  { value: "image_gallery", labelKey: CONTENT_TYPE_LABEL_KEYS.image_gallery },
  { value: "vr360", labelKey: CONTENT_TYPE_LABEL_KEYS.vr360 },
  { value: "document", labelKey: CONTENT_TYPE_LABEL_KEYS.document },
];

export const CONTENT_STATUS_LABEL_KEYS = {
  pending: "contentStatus.pendingLabel",
  processing: "contentStatus.processingLabel",
  ready: "contentStatus.readyLabel",
  error: "contentStatus.errorLabel",
} as const satisfies Record<ContentStatus, MessageId>;

/**
 * コンテンツ種別に対応する表示ラベルを返す（未知の種別はそのまま返す）。
 */
export function getContentTypeLabel(t: TFunction, contentType: string): string {
  if (Object.hasOwn(CONTENT_TYPE_LABEL_KEYS, contentType)) {
    return t(CONTENT_TYPE_LABEL_KEYS[contentType as ContentType]);
  }
  return contentType;
}

/**
 * コンテンツ状態に対応する表示ラベルを返す（未知の状態はそのまま返す）。
 */
export function getContentStatusLabel(t: TFunction, status: string): string {
  if (Object.hasOwn(CONTENT_STATUS_LABEL_KEYS, status)) {
    return t(CONTENT_STATUS_LABEL_KEYS[status as ContentStatus]);
  }
  return status;
}
