"use client";

import { formatWhen } from "./format-when";

export function LocalTime({ value }: { value: string }) {
  return <time dateTime={value} suppressHydrationWarning>{formatWhen(value)}</time>;
}
