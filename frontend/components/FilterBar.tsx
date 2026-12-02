"use client";

import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Segmented } from "@/lib/nuage-ui";
import type { ContentType } from "@/lib/types";

export interface FilterOption {
  value: ContentType | "";
  labelKey?: string;
  label?: string;
}

interface Props {
  types: FilterOption[];
  currentType: string;
  currentChannel?: string;
  basePath?: string;
}

export default function FilterBar({ types, currentType, currentChannel, basePath = "/" }: Props) {
  const router = useRouter();
  const { t } = useLanguage();

  function handleChange(value: string) {
    const query = new URLSearchParams();
    if (currentChannel) query.set("channel", currentChannel);
    if (value) query.set("type", value);
    const qs = query.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  const options = types.map((opt) => ({
    value: opt.value,
    label: opt.labelKey ? t(opt.labelKey) : (opt.label ?? ""),
  }));

  return (
    <Segmented
      label={t("home.title")}
      options={options}
      value={currentType}
      onChange={handleChange}
    />
  );
}
