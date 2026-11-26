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

function blockAt(lines: string[], block: string[]): number {
  if (block.length === 0) {
    return -1;
  }
  for (let start = 0; start <= lines.length - block.length; start += 1) {
    const matches = block.every((line, offset) => lines[start + offset] === line);
    if (matches) {
      return start;
    }
  }
  return -1;
}

const alreadyAdopted = "This suggestion was already adopted.";
const noLongerApplies = "This suggestion no longer applies because the article text changed.";

function placeOf(before: string, hunk: Hunk): { lead: string | null; follow: string | null } {
  const lines = linesOf(before);
  const followIndex = hunk.start + hunk.deleted.length;
  return {
    lead: hunk.start > 0 ? lines[hunk.start - 1] : null,
    follow: followIndex < lines.length ? lines[followIndex] : null,
  };
}

function occurrences(lines: string[], needle: string[]): number[] {
  if (needle.length === 0) {
    return [];
  }
  const found: number[] = [];
  for (let start = 0; start <= lines.length - needle.length; start += 1) {
    if (needle.every((line, offset) => lines[start + offset] === line)) {
      found.push(start);
    }
  }
  return found;
}

function replacementAt(body: string, before: string, hunk: Hunk): number | null {
  const current = linesOf(body);
  const { lead, follow } = placeOf(before, hunk);
  const needle = [
    ...(lead === null ? [] : [lead]),
    ...hunk.deleted,
    ...(follow === null ? [] : [follow]),
  ];
  if (needle.length === 0) {
    return current.length === 0 ? 0 : null;
  }
  const found = occurrences(current, needle);
  if (found.length !== 1) {
    return null;
  }
  return found[0] + (lead === null ? 0 : 1);
}

export function adoptDisabledReason(body: string, before: string, after: string, index: number, adopted = false): string | null {
  if (adopted) {
    return alreadyAdopted;
  }
  if (canAdopt(body, before, after, index)) {
    return null;
  }
  const hunk = hunksBetween(before, after)[index];
  if (!hunk) {
    return noLongerApplies;
  }
  const current = linesOf(body);
  const added = hunk.added.length > 0 && blockAt(current, hunk.added) >= 0;
  const removed = hunk.added.length === 0 && hunk.deleted.length > 0 && blockAt(current, hunk.deleted) < 0;
  return added || removed ? alreadyAdopted : noLongerApplies;
}

export function canAdopt(body: string, before: string, after: string, index: number): boolean {
  const hunk = hunksBetween(before, after)[index];
  if (!hunk) {
    return false;
  }
  const current = linesOf(body);
  if (hunk.added.length > 0 && blockAt(current, hunk.added) >= 0) {
    return false;
  }
  return replacementAt(body, before, hunk) !== null;
}

export function adoptSuggestion(body: string, before: string, after: string, index: number): string {
  const hunk = hunksBetween(before, after)[index];
  const start = hunk ? replacementAt(body, before, hunk) : null;
  if (!hunk || start === null || !canAdopt(body, before, after, index)) {
    return body;
  }
  const current = linesOf(body);
  current.splice(start, hunk.deleted.length, ...hunk.added);
  return current.join("\n");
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

