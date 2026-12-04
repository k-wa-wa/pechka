import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import SettingsPanel from "./SettingsPanel";

const meta: Meta<typeof SettingsPanel> = {
  title: "Components/SettingsPanel",
  component: SettingsPanel,
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj<typeof SettingsPanel>;

export const Default: Story = {};
