import { StatusTone, valueForLabel } from "../terms";
import type { StatusOption } from "../../components/status-select";

export const articleStatusLabels = {
  live: "Live",
  archived: "Archived",
} as const;

export type ArticleListLive = keyof typeof articleStatusLabels;

export const articleStatusChoices: StatusOption[] = (
  Object.entries(articleStatusLabels) as Array<[ArticleListLive, string]>
).map(([key, label]) => ({
  value: label,
  label,
  tone: key === "live" ? StatusTone.Positive : StatusTone.Neutral,
}));

export function articleStatusFromLabel(label: string): ArticleListLive | null {
  const value = valueForLabel(articleStatusLabels, label);
  return value === "live" || value === "archived" ? value : null;
}