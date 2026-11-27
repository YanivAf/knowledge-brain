import { Badge } from "@mantine/core";
import { StatusTone } from "../business/terms";

const statusToneColor: Record<StatusTone, string> = {
  [StatusTone.Positive]: "green",
  [StatusTone.Neutral]: "gray",
  [StatusTone.Warn]: "yellow",
  [StatusTone.Negative]: "red",
  [StatusTone.Info]: "blue",
};

export function toneColor(tone: StatusTone): string {
  return statusToneColor[tone];
}

export function StatusPill({ tone, children, size }: { tone: StatusTone; children: string; size?: "xs" | "sm" | "md" | "lg" }) {
  return (
    <Badge color={statusToneColor[tone]} variant="light" size={size}>
      {children}
    </Badge>
  );
}
