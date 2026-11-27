import { Alert } from "@mantine/core";
import type { ReactNode } from "react";

const color = {
  success: "green",
  warning: "yellow",
  danger: "red",
} as const;

export function Notice({ tone, children, mt }: { tone: keyof typeof color; children: ReactNode; mt?: string }) {
  return <Alert color={color[tone]} variant="light" mt={mt}>{children}</Alert>;
}
