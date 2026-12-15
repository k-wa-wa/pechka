import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SAMPLE_MARKDOWN } from "@/mocks/fixtures";
import DocumentViewer from "./DocumentViewer";

const meta: Meta<typeof DocumentViewer> = {
  // nuage-i18n-ignore: Storybook のストーリー階層名（画面表示文言ではない）
  title: "Components/DocumentViewer",
  component: DocumentViewer,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof DocumentViewer>;

export const Markdown: Story = {
  args: {
    // nuage-i18n-ignore: Storybook サンプルデータ（翻訳対象外）
    title: "2024年度 活動報告書",
    documentKey: "resources/documents/doc001/document.md",
    documentMimeType: "text/markdown",
    initialMarkdown: SAMPLE_MARKDOWN,
  },
};

export const PDF: Story = {
  args: {
    // nuage-i18n-ignore: Storybook サンプルデータ（翻訳対象外）
    title: "システム構成ガイド (PDF)",
    documentKey: "resources/documents/doc002/document.pdf",
    documentMimeType: "application/pdf",
  },
};

export const MissingDocument: Story = {
  args: {
    // nuage-i18n-ignore: Storybook サンプルデータ（翻訳対象外）
    title: "未登録ドキュメント",
    documentKey: null,
    documentMimeType: null,
  },
};
