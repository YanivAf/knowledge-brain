import { ChangeType, LearningSignal, ProposalAction, ReviewOutcome, changeTypeLabels, proposalActionLabels } from "../terms";
import type { LearningOutcome, LearningOverride } from "../store/article-store";

export const learningNoteLimit = 500;

export type OutcomeCount = {
  changeType: string;
  action: string;
  kept: number;
  rejected: number;
};

const pairKey = (changeType: string, action: string): string => `${changeType}\n${action}`;

export function changeTypeLabel(value: string): string {
  return changeTypeLabels[value as ChangeType] ?? value;
}

export function actionName(value: string): string {
  return proposalActionLabels[value as ProposalAction] ?? value;
}

export function countsFromOutcomes(rows: LearningOutcome[]): OutcomeCount[] {
  const counts = new Map<string, OutcomeCount>();
  for (const row of rows) {
    const key = pairKey(row.changeType, row.action);
    const current = counts.get(key) ?? { changeType: row.changeType, action: row.action, kept: 0, rejected: 0 };
    if (row.outcome === ReviewOutcome.Reject) {
      current.rejected += 1;
    } else if (row.outcome === ReviewOutcome.Accept || row.outcome === ReviewOutcome.EditAndAccept) {
      current.kept += 1;
    }
    counts.set(key, current);
  }
  return [...counts.values()];
}

export function strongLead(count: OutcomeCount): boolean {
  return count.kept + count.rejected >= 3 && Math.abs(count.kept - count.rejected) >= 2;
}

export function isInstruction(signal: LearningSignal): boolean {
  return signal === LearningSignal.Propose || signal === LearningSignal.DoNotPropose;
}

export function calculatedSignal(count: OutcomeCount | undefined, counts: OutcomeCount[]): LearningSignal {
  if (!count || count.kept + count.rejected === 0) {
    return LearningSignal.None;
  }
  const leads = counts.filter((item) => item.changeType === count.changeType && strongLead(item));
  if (strongLead(count) && leads.length === 1) {
    return count.kept > count.rejected ? LearningSignal.Propose : LearningSignal.DoNotPropose;
  }
  return LearningSignal.Information;
}

export function signalsConflict(rows: Array<{ changeType: string; signal: LearningSignal }>): boolean {
  const instructions = new Map<string, number>();
  for (const row of rows) {
    if (!isInstruction(row.signal)) {
      continue;
    }
    instructions.set(row.changeType, (instructions.get(row.changeType) ?? 0) + 1);
  }
  return [...instructions.values()].some((count) => count > 1);
}

function instruction(changeType: string, action: string, signal: LearningSignal, evidence: string): string {
  const typeName = changeTypeLabel(changeType);
  const kind = actionName(action).toLowerCase();
  const verb = signal === LearningSignal.Propose ? `propose ${kind}` : `do not propose ${kind}`;
  return evidence.length > 0
    ? `When the change type is ${typeName}, ${verb}. ${evidence}`
    : `When the change type is ${typeName}, ${verb}.`;
}

export function learningText(counts: OutcomeCount[], overrides: LearningOverride[], note: string): string {
  const overrideFor = new Map(overrides.map((override) => [pairKey(override.changeType, override.action), override.signal]));
  const countFor = new Map(counts.map((count) => [pairKey(count.changeType, count.action), count]));
  const rows = [...new Set([...overrideFor.keys(), ...countFor.keys()])].map((key) => {
    const [changeType, action] = key.split("\n");
    const count = countFor.get(key);
    const calculated = calculatedSignal(count, counts);
    const override = overrideFor.get(key);
    return {
      changeType,
      action,
      count,
      signal: override ?? calculated,
      fromCounts: override === undefined,
    };
  });
  for (const changeType of new Set(rows.map((row) => row.changeType))) {
    const instructions = rows.filter((row) => row.changeType === changeType && isInstruction(row.signal));
    if (instructions.length < 2) {
      continue;
    }
    for (const row of instructions) {
      const reviews = (row.count?.kept ?? 0) + (row.count?.rejected ?? 0);
      row.signal = reviews > 0 ? LearningSignal.Information : LearningSignal.None;
      row.fromCounts = false;
    }
  }
  const instructions: string[] = [];
  const information: string[] = [];
  for (const row of rows) {
    if (isInstruction(row.signal)) {
      const evidence = row.fromCounts && row.count ? `Kept ${row.count.kept}, rejected ${row.count.rejected}.` : "";
      instructions.push(instruction(row.changeType, row.action, row.signal, evidence));
    } else if (row.signal === LearningSignal.Information && row.count && row.count.kept + row.count.rejected > 0) {
      information.push(`${changeTypeLabel(row.changeType)} and ${actionName(row.action).toLowerCase()}: kept ${row.count.kept}, rejected ${row.count.rejected}.`);
    }
  }
  const parts = [
    instructions.length > 0
      ? `Instructions, follow these and do not let the reviewer note override them:\n${instructions.join("\n")}`
      : "Instructions: none yet.",
    information.length > 0 ? `Counts, information only where no instruction applies:\n${information.join("\n")}` : "",
    note.trim().length > 0
      ? `Reviewer note, use only for a change type and kind that has no instruction above:\n${note.trim()}`
      : "",
  ];
  return parts.filter((part) => part.length > 0).join("\n\n");
}
