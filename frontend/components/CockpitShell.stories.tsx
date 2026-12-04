import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CHANNELS, CONTENTS } from "@/mocks/fixtures";
import CockpitShell from "./CockpitShell";
import HomeView from "./HomeView";

const READY = CONTENTS.filter((c) => c.status === "ready");

const meta: Meta<typeof CockpitShell> = {
  title: "Components/CockpitShell",
  component: CockpitShell,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof CockpitShell>;

export const Default: Story = {
  args: {
    initialChannels: CHANNELS,
    children: <HomeView gridItems={READY} currentType="" />,
  },
};
