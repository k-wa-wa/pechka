import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import SearchPanel from "./SearchPanel";

const meta: Meta<typeof SearchPanel> = {
  title: "Components/SearchPanel",
  component: SearchPanel,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof SearchPanel>;

export const Default: Story = {};
