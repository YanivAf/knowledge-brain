import { LearningSignal, ReviewOutcome } from "../../../business/terms";
import type { ProductChange } from "../article-store.types";

export const libraryLimit = 1000;

export class VersionConflict extends Error {}

export function storedSignal(effect: string): LearningSignal | null {
  return Object.values(LearningSignal).find((signal) => signal === effect) ?? null;
}

export function reviewOutcome(value: string | null): ReviewOutcome | null {
  if (value === ReviewOutcome.Accept || value === ReviewOutcome.EditAndAccept || value === ReviewOutcome.Reject) {
    return value;
  }
  return null;
}

const helpCategories = ["Plans & Billing", "Integrations", "Automations", "Views", "Boards"] as const;

export function categoryForNewArticle(title: string, body: string): string {
  const text = `${title}\n${body}`.toLowerCase();
  return helpCategories.find((category) => text.includes(category.toLowerCase())) ?? "Boards";
}

export function helpArticleUrl(id: string, title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `https://help.taskflow.example/articles/${id}${slug.length > 0 ? `-${slug}` : ""}`;
}

export function productChangeOnly(row: ProductChange & { proposalCount: number }): ProductChange {
  return {
    id: row.id,
    source: row.source,
    title: row.title,
    changeType: row.changeType,
    plansAffected: row.plansAffected,
    description: row.description,
    publishedAt: row.publishedAt,
    status: row.status,
    username: row.username,
    retryUsername: row.retryUsername,
  };
}

export function likeTerm(term: string): string {
  return `%${term.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
}

export function pushLikeClause(clauses: string[], values: string[], column: string, term: string | undefined): void {
  const trimmed = term?.trim();
  if (!trimmed) {
    return;
  }
  clauses.push(`${column} LIKE ? ESCAPE '\\'`);
  values.push(likeTerm(trimmed));
}

export function parseTagsField(tags: string): string[] {
  const parsed: unknown = JSON.parse(tags);
  return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === "string") : [];
}