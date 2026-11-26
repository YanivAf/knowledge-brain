import { ReviewOutcome } from "../terms";

export type SuggestionLine = {
  kind: "add" | "delete";
  text: string;
};

type Hunk = {
  start: number;
  deleted: string[];
  added: string[];
};

function linesOf(text: string): string[] {
  const normalized = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  if (normalized.length === 0) {
    return [];
  }
  return normalized.split("\n");
}

function hunksBetween(before: string, after: string): Hunk[] {
  const previous = linesOf(before);
  const next = linesOf(after);
  const scores = Array.from({ length: previous.length + 1 }, () => Array<number>(next.length + 1).fill(0));
  for (let i = previous.length - 1; i >= 0; i -= 1) {
    for (let j = next.length - 1; j >= 0; j -= 1) {
      scores[i][j] = previous[i] === next[j]
        ? scores[i + 1][j + 1] + 1
        : Math.max(scores[i + 1][j], scores[i][j + 1]);
    }
  }
  const hunks: Hunk[] = [];
  let current: Hunk | null = null;
  let i = 0;
  let j = 0;
  const ensure = (): Hunk => {
    if (!current) {
      current = { start: i, deleted: [], added: [] };
    }
    return current;
  };
  while (i < previous.length && j < next.length) {
    if (previous[i] === next[j]) {
      if (current) {
        hunks.push(current);
        current = null;
      }
      i += 1;
      j += 1;
    } else if (scores[i + 1][j] >= scores[i][j + 1]) {
      ensure().deleted.push(previous[i]);
      i += 1;
    } else {
      ensure().added.push(next[j]);
      j += 1;
    }
  }
  while (i < previous.length) {
    ensure().deleted.push(previous[i]);
    i += 1;
  }
  while (j < next.length) {
    ensure().added.push(next[j]);
    j += 1;
  }
  if (current) {
    hunks.push(current);
  }
  return hunks;
}

export type AnnotatedLine = {
  kind: "add" | "delete" | "same";
  text: string;
};

export function publishedAgainstProposal(proposal: string, published: string): AnnotatedLine[] {
  const previous = linesOf(proposal);
  const next = linesOf(published);
  const scores = Array.from({ length: previous.length + 1 }, () => Array<number>(next.length + 1).fill(0));
  for (let i = previous.length - 1; i >= 0; i -= 1) {
    for (let j = next.length - 1; j >= 0; j -= 1) {
      scores[i][j] = previous[i] === next[j]
        ? scores[i + 1][j + 1] + 1
        : Math.max(scores[i + 1][j], scores[i][j + 1]);
    }
  }
  const lines: AnnotatedLine[] = [];
  let i = 0;
  let j = 0;
  while (i < previous.length && j < next.length) {
    if (previous[i] === next[j]) {
      lines.push({ kind: "same", text: previous[i] });
      i += 1;
      j += 1;
    } else if (scores[i + 1][j] >= scores[i][j + 1]) {
      lines.push({ kind: "delete", text: previous[i] });
      i += 1;
    } else {
      lines.push({ kind: "add", text: next[j] });
      j += 1;
    }
  }
  while (i < previous.length) {
    lines.push({ kind: "delete", text: previous[i] });
    i += 1;
  }
  while (j < next.length) {
    lines.push({ kind: "add", text: next[j] });
    j += 1;
  }
  return lines;
}

export function suggestionHunks(before: string, after: string): SuggestionLine[][] {
  return hunksBetween(before, after).map((hunk) => [
    ...hunk.deleted.map((text) => ({ kind: "delete" as const, text })),
    ...hunk.added.map((text) => ({ kind: "add" as const, text })),
  ]);
}

function applyHunks(before: string, selected: Hunk[]): string {
  const lines = linesOf(before);
  for (const hunk of [...selected].reverse()) {
    lines.splice(hunk.start, hunk.deleted.length, ...hunk.added);
  }
  return lines.join("\n");
}

export function savedReviewOutcome(suggested: string, saved: string): ReviewOutcome.Accept | ReviewOutcome.EditAndAccept {
  const same = suggested.replaceAll("\r\n", "\n").replaceAll("\r", "\n") === saved.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  return same ? ReviewOutcome.Accept : ReviewOutcome.EditAndAccept;
}

export function documentFromChoices(before: string, after: string, adopted: number[]): string {
  const hunks = hunksBetween(before, after);
  const selected = adopted.flatMap((index) => {
    const hunk = hunks[index];
    return hunk ? [hunk] : [];
  });
  return applyHunks(before, selected);
}

export function articleAfterApproval(before: string, after: string, index: number): string {
  return documentFromChoices(before, after, [index]);
}

export function proposalAfterRejection(before: string, after: string, index: number): string {
  const hunks = hunksBetween(before, after);
  return applyHunks(before, hunks.filter((_, hunkIndex) => hunkIndex !== index));
}
