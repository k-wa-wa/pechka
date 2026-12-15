import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CONTENTS } from "@/mocks/fixtures";
import HomeView from "./HomeView";

const READY = CONTENTS.filter((c) => c.status === "ready");

const meta: Meta<typeof HomeView> = {
  // nuage-i18n-ignore: Storybook のストーリー階層名（画面表示文言ではない）
  title: "Components/HomeView",
  component: HomeView,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof HomeView>;

export const Default: Story = {
  args: {
    gridItems: READY,
    currentType: "",
  },
};

export const FilteredByVideo: Story = {
  args: {
    gridItems: READY.filter((c) => c.content_type === "video"),
    currentType: "video",
  },
};

export const Empty: Story = {
  args: {
    gridItems: [],
    currentType: "",
  },
};
