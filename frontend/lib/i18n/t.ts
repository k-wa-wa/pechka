"use client";

import {
  createT as createCoreT,
  type IntlFormatter,
  type MessageIdOf,
  type TranslateFn,
} from "@nuage/ui/intl";
import type { MessageArgs } from "./generated/messageArgs";

// @nuage/ui/intl が "use client"; を持つため、Server Component から直接呼ばず
// Client Component 内では useT()、React 外では createT(intl) を使う。
// 文字列を動的に組み立てた ID は型が通っても i18n:verify の未使用キー検査（AST 走査）で落ちるため、
// 値で選ぶときは `as const satisfies Record<X, MessageId>` の対応表を置いて引いてから t() に渡す。
export type MessageId = MessageIdOf<MessageArgs>;
export type TFunction = TranslateFn<MessageArgs>;

/**
 * `IntlShape` 互換オブジェクトからアプリ用の型付き `t()` 関数を生成する。
 */
export function createT(intl: IntlFormatter): TFunction {
  return createCoreT<MessageArgs>(intl);
}
