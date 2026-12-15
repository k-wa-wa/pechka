"use client";

import { useT as useCoreT } from "@nuage/ui/intl";
import type { MessageArgs } from "./generated/messageArgs";
import type { TFunction } from "./t";

/**
 * React コンポーネント内でアプリの `MessageArgs` に束縛された型付き `t()` を返す。
 */
export function useT(): TFunction {
  return useCoreT<MessageArgs>();
}
