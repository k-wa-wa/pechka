import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import SearchPanel from "./SearchPanel";

const meta: Meta<typeof SearchPanel> = {
  // nuage-i18n-ignore: Storybook のストーリー階層名（画面表示文言ではない）
  title: "Components/SearchPanel",
  component: SearchPanel,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof SearchPanel>;

export const Default: Story = {};
