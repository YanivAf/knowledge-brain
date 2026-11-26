import { Badge } from "@mantine/core";
import { StatusTone } from "../terms";

const statusToneColor: Record<StatusTone, string> = {
  [StatusTone.Positive]: "green",
  [StatusTone.Neutral]: "gray",
  [StatusTone.Warn]: "yellow",
  [StatusTone.Negative]: "red",
  [StatusTone.Info]: "blue",
};

export function StatusPill({ tone, children }: { tone: StatusTone; children: string }) {
  return (
    <Badge color={statusToneColor[tone]} variant="light">
      {children}
    </Badge>
  );
}
