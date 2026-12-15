"use client";

import {
  createT as createCoreT,
  type IntlFormatter,
  type MessageIdOf,
  type TranslateFn,
} from "@nuage/ui/intl";
import type { MessageArgs } from "./generated/messageArgs";

export type MessageId = MessageIdOf<MessageArgs>;
export type TFunction = TranslateFn<MessageArgs>;

/**
 * `IntlShape` 互換オブジェクトからアプリ用の型付き `t()` 関数を生成する。
 */
export function createT(intl: IntlFormatter): TFunction {
  return createCoreT<MessageArgs>(intl);
}
