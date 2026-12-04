"use client";

import type { NuageUILabels } from "@nuage/ui";
import type React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Language = "ja" | "en";

export type Translations = Record<string, string>;

export const dictionaries: Record<Language, Translations> = {
  ja: {
    // Nav
    "nav.home": "ホーム",
    "nav.admin": "管理画面",
    "nav.search": "検索",
    "nav.searchHint": "検索 (⌘K)",
    "nav.settings": "設定",

    // Common & @nuage/ui shared labels
    "common.itemsCount": "件",
    "ui.back": "戻る",
    "ui.close": "閉じる",
    "ui.loading": "読み込み中",
    "ui.search": "検索",
    "ui.clear": "消す",
    "ui.tabs": "タブ",
    "ui.resizeAside": "ペインの幅を調整",
    "ui.prevPage": "前へ",
    "ui.nextPage": "次へ",
    "ui.page": "ページ",

    // 404
    "notFound.message": "お探しのページは見つかりませんでした",
    "notFound.backHome": "ホームに戻る",

    // Settings Modal
    "settings.title": "設定",
    "settings.language": "言語",
    "settings.close": "閉じる",
    "settings.langJa": "日本語",
    "settings.langEn": "English",

    // Home & Filter
    "home.title": "コンテンツ一覧",
    "home.noContents": "コンテンツがありません",
    "filter.all": "すべて",
    "filter.allChannels": "すべてのチャンネル",
    "filter.contentType": "コンテンツ種別で絞り込み",
    "channel.label": "チャンネル",
    "channel.empty": "チャンネルがありません",

    // Search Modal
    "search.placeholder": "コンテンツを検索...",
    "search.searching": "検索中...",
    "search.noResultsPrefix": "「",
    "search.noResultsSuffix": "」に一致するコンテンツが見つかりません",

    // Content Detail & Player
    "content.published": "公開",
    "content.minutes": "分",
    "content.seconds": "秒",
    "player.loading": "読み込み中...",
    "player.loadingVr": "VRビューアを読み込み中...",
    "player.notFound": "動画が見つかりません",
    "player.quality": "画質:",
    "vr.notFound": "VRコンテンツが見つかりません",

    // Document Viewer
    "document.loading": "ドキュメントを読み込み中...",
    "document.notFound": "ドキュメントが見つかりません",
    "document.loadError": "ドキュメントの読み込みに失敗しました",
    "document.openNewTab": "別タブで開く",
    "document.download": "ダウンロード",
    "document.copyCode": "コピー",
    "document.copied": "コピー完了",

    // Admin & Table
    "admin.title": "管理画面",
    "admin.itemsCount": "件",
    "admin.table.colTitle": "タイトル",
    "admin.table.colChannel": "チャンネル",
    "admin.table.colType": "種別",
    "admin.table.colStatus": "ステータス",
    "admin.table.colTags": "タグ",
    "admin.table.colUpdatedAt": "更新日時",
    "admin.table.btnEdit": "編集",
    "admin.table.btnSubtitles": "字幕",
    "admin.table.btnUpload": "動画をアップロード",
    "admin.table.btnArchive": "アーカイブ",
    "admin.table.btnUnarchive": "アーカイブ解除",
    "admin.table.badgeArchived": "アーカイブ済み",
    "admin.table.confirmArchive":
      "このコンテンツをアーカイブしますか？公開画面から見えなくなります。",
    "admin.table.confirmUnarchive": "このコンテンツのアーカイブを解除しますか？",
    "admin.table.archiveError": "処理に失敗しました",
    "admin.table.noContents": "コンテンツがありません",
    "admin.pagination.prev": "前へ",
    "admin.pagination.next": "次へ",
    "admin.pagination.pageLabel": "ページ",
    "admin.pagination.loadError": "ページの読み込みに失敗しました",
    "admin.sort.label": "並び替え",
    "admin.sort.updatedDesc": "更新日時（新しい順）",
    "admin.sort.updatedAsc": "更新日時（古い順）",
    "admin.sort.createdDesc": "作成日時（新しい順）",
    "admin.sort.createdAsc": "作成日時（古い順）",
    "admin.sort.titleAsc": "タイトル（昇順）",
    "admin.sort.titleDesc": "タイトル（降順）",

    // Subtitle Editor Modal
    "subtitle.titlePrefix": "字幕編集",
    "subtitle.loading": "読み込み中...",
    "subtitle.empty": "このコンテンツには字幕がありません",
    "subtitle.statusPublished": "公開中",
    "subtitle.statusDraft": "下書き",
    "subtitle.linesUnit": "行",
    "subtitle.flaggedPrefix": "要確認 ",
    "subtitle.flaggedSuffix": "件",
    "subtitle.publish": "公開する",
    "subtitle.unpublish": "非公開に戻す",
    "subtitle.originalPrefix": "元: ",
    "subtitle.insertAfter": "この行の後に挿入",
    "subtitle.delete": "削除",

    // Edit Modal
    "editModal.title": "コンテンツを編集",
    "editModal.fieldChannel": "チャンネル",
    "editModal.fieldTitle": "タイトル",
    "editModal.fieldDescription": "説明",
    "editModal.fieldTags": "タグ (カンマ区切り)",
    "editModal.fieldStatus": "ステータス",
    "editModal.btnSave": "保存",
    "editModal.btnCancel": "キャンセル",
    "editModal.saving": "保存中...",

    // Upload Modal
    "uploadModal.title": "動画をアップロード",
    "uploadModal.fieldChannel": "チャンネル",
    "uploadModal.fieldFile": "動画ファイル",
    "uploadModal.fieldTitle": "タイトル",
    "uploadModal.fieldDescription": "説明",
    "uploadModal.fieldTags": "タグ (カンマ区切り)",
    "uploadModal.btnUpload": "アップロード",
    "uploadModal.btnCancel": "キャンセル",
    "uploadModal.uploading": "アップロード中...",
    "uploadModal.uploadFailed": "アップロードに失敗しました",
    "uploadModal.fileHint": "対応形式: 動画 (mp4 等) / ドキュメント (.md, .pdf)",
  },
  en: {
    // Nav
    "nav.home": "Home",
    "nav.admin": "Admin",
    "nav.search": "Search",
    "nav.searchHint": "Search (⌘K)",
    "nav.settings": "Settings",

    // Common & @nuage/ui shared labels
    "common.itemsCount": "items",
    "ui.back": "Back",
    "ui.close": "Close",
    "ui.loading": "Loading",
    "ui.search": "Search",
    "ui.clear": "Clear",
    "ui.tabs": "Tabs",
    "ui.resizeAside": "Resize sidebar",
    "ui.prevPage": "Previous",
    "ui.nextPage": "Next",
    "ui.page": "Page",

    // 404
    "notFound.message": "The page you are looking for could not be found.",
    "notFound.backHome": "Back to Home",

    // Settings Modal
    "settings.title": "Settings",
    "settings.language": "Language",
    "settings.close": "Close",
    "settings.langJa": "Japanese (日本語)",
    "settings.langEn": "English",

    // Home & Filter
    "home.title": "Contents",
    "home.noContents": "No contents found",
    "filter.all": "All",
    "filter.allChannels": "All Channels",
    "filter.contentType": "Filter by content type",
    "channel.label": "Channel",
    "channel.empty": "No channels",

    // Search Modal
    "search.placeholder": "Search contents...",
    "search.searching": "Searching...",
    "search.noResultsPrefix": 'No contents matching "',
    "search.noResultsSuffix": '"',

    // Content Detail & Player
    "content.published": "Published",
    "content.minutes": "m ",
    "content.seconds": "s",
    "player.loading": "Loading...",
    "player.loadingVr": "Loading VR viewer...",
    "player.notFound": "Video not found",
    "player.quality": "Quality:",
    "vr.notFound": "VR content not found",

    // Document Viewer
    "document.loading": "Loading document...",
    "document.notFound": "Document not found",
    "document.loadError": "Failed to load document",
    "document.openNewTab": "Open in new tab",
    "document.download": "Download",
    "document.copyCode": "Copy",
    "document.copied": "Copied",

    // Admin & Table
    "admin.title": "Admin Panel",
    "admin.itemsCount": "items",
    "admin.table.colTitle": "Title",
    "admin.table.colChannel": "Channel",
    "admin.table.colType": "Type",
    "admin.table.colStatus": "Status",
    "admin.table.colTags": "Tags",
    "admin.table.colUpdatedAt": "Updated At",
    "admin.table.btnEdit": "Edit",
    "admin.table.btnSubtitles": "Subtitles",
    "admin.table.btnUpload": "Upload Video",
    "admin.table.btnArchive": "Archive",
    "admin.table.btnUnarchive": "Unarchive",
    "admin.table.badgeArchived": "Archived",
    "admin.table.confirmArchive": "Archive this content? It will be hidden from the public site.",
    "admin.table.confirmUnarchive": "Unarchive this content?",
    "admin.table.archiveError": "Failed to process request",
    "admin.table.noContents": "No contents found",
    "admin.pagination.prev": "Previous",
    "admin.pagination.next": "Next",
    "admin.pagination.pageLabel": "Page",
    "admin.pagination.loadError": "Failed to load page",
    "admin.sort.label": "Sort by",
    "admin.sort.updatedDesc": "Updated (Newest)",
    "admin.sort.updatedAsc": "Updated (Oldest)",
    "admin.sort.createdDesc": "Created (Newest)",
    "admin.sort.createdAsc": "Created (Oldest)",
    "admin.sort.titleAsc": "Title (A–Z)",
    "admin.sort.titleDesc": "Title (Z–A)",

    // Subtitle Editor Modal
    "subtitle.titlePrefix": "Edit Subtitles",
    "subtitle.loading": "Loading...",
    "subtitle.empty": "No subtitles available for this content",
    "subtitle.statusPublished": "Published",
    "subtitle.statusDraft": "Draft",
    "subtitle.linesUnit": "lines",
    "subtitle.flaggedPrefix": "Flagged: ",
    "subtitle.flaggedSuffix": "",
    "subtitle.publish": "Publish",
    "subtitle.unpublish": "Unpublish",
    "subtitle.originalPrefix": "Original: ",
    "subtitle.insertAfter": "Insert cue after",
    "subtitle.delete": "Delete",

    // Edit Modal
    "editModal.title": "Edit Content",
    "editModal.fieldChannel": "Channel",
    "editModal.fieldTitle": "Title",
    "editModal.fieldDescription": "Description",
    "editModal.fieldTags": "Tags (comma separated)",
    "editModal.fieldStatus": "Status",
    "editModal.btnSave": "Save",
    "editModal.btnCancel": "Cancel",
    "editModal.saving": "Saving...",

    // Upload Modal
    "uploadModal.title": "Upload Video",
    "uploadModal.fieldChannel": "Channel",
    "uploadModal.fieldFile": "Video File",
    "uploadModal.fieldTitle": "Title",
    "uploadModal.fieldDescription": "Description",
    "uploadModal.fieldTags": "Tags (comma separated)",
    "uploadModal.btnUpload": "Upload",
    "uploadModal.btnCancel": "Cancel",
    "uploadModal.uploading": "Uploading...",
    "uploadModal.uploadFailed": "Upload failed",
    "uploadModal.fileHint": "Supported: Video (mp4, etc.) / Document (.md, .pdf)",
  },
};

export function createNuageUILabels(t: (key: string) => string): NuageUILabels {
  return {
    back: t("ui.back"),
    close: t("ui.close"),
    loading: t("ui.loading"),
    search: t("ui.search"),
    clear: t("ui.clear"),
    tabs: t("ui.tabs"),
    resizeAside: t("ui.resizeAside"),
    badgeCount: (count: number) => `${count} ${t("common.itemsCount")}`,
    prevPage: t("ui.prevPage"),
    nextPage: t("ui.nextPage"),
    page: t("ui.page"),
  };
}

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  uiLabels: NuageUILabels;
}

const defaultT = (key: string) => dictionaries.en[key] ?? key;

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  t: defaultT,
  uiLabels: createNuageUILabels(defaultT),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    const saved = localStorage.getItem("pechka_lang") as Language | null;
    if (saved && (saved === "ja" || saved === "en")) {
      setLanguageState(saved);
    } else {
      setLanguageState("en");
    }
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("pechka_lang", lang);
  }, []);

  const t = useMemo(() => {
    return (key: string): string => {
      return dictionaries[language]?.[key] ?? dictionaries.en?.[key] ?? key;
    };
  }, [language]);

  const uiLabels = useMemo(() => createNuageUILabels(t), [t]);

  const value = useMemo(
    () => ({ language, setLanguage, t, uiLabels }),
    [language, setLanguage, t, uiLabels],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
