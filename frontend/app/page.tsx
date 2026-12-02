import HomeView from "@/components/HomeView";
import { getContents } from "@/lib/api";
import type { ContentType } from "@/lib/types";

// Force dynamic to always get fresh data
export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ type?: string }>;
}

export default async function HomePage({ searchParams }: Props) {
  const params = await searchParams;
  const contentType = (params.type as ContentType) || undefined;

  const allContents = await getContents({ limit: 100, content_type: contentType }).catch(() => []);

  // Grid: ready items only
  const gridItems = allContents.filter((c) => c.status === "ready");

  return <HomeView gridItems={gridItems} currentType={params.type ?? ""} />;
}
