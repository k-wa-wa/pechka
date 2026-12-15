import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { VARIANTS } from "@/mocks/fixtures";
import VideoPlayer from "./VideoPlayer";

const meta: Meta<typeof VideoPlayer> = {
  // nuage-i18n-ignore: Storybook のストーリー階層名（画面表示文言ではない）
  title: "Components/VideoPlayer",
  component: VideoPlayer,
  parameters: { layout: "padded" },
  args: {
    shortId: "vid001",
    hasSubtitles: false,
  },
};

export default meta;
type Story = StoryObj<typeof VideoPlayer>;

// hls_key points at a non-existent stream in Storybook — hls.js reports a
// real HLS load error, which is the expected fallback UI without a media
// backend running.
export const MultipleQualities: Story = {
  args: { variants: VARIANTS.vid001 },
};

export const NotFound: Story = {
  args: { variants: [] },
};
