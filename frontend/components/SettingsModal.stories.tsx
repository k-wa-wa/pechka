import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import SettingsModal from "./SettingsModal";

const meta: Meta<typeof SettingsModal> = {
  // nuage-i18n-ignore: Storybook のストーリー階層名（画面表示文言ではない）
  title: "Components/SettingsModal",
  component: SettingsModal,
  parameters: { layout: "fullscreen" },
  args: {
    isOpen: true,
    onClose: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof SettingsModal>;

export const Default: Story = {};
