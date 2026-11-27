import {
  ChangeSource,
  ChangeType,
  DraftStatus,
  ProposalAction,
  ProposalListState,
  ReviewOutcome,
  changeSourceLabels,
  changeTypeLabels,
  draftStatusLabels,
  optionLabels,
  proposalActionLabels,
  proposalActionTones,
  proposalStateLabels,
  proposalStateTones,
  draftStatusTones,
  StatusTone,
  valueForLabel,
} from "../terms";
import type { StatusOption } from "../../components/status-select";

export const changeSourceOptions = optionLabels(changeSourceLabels);

export const draftStatusChoices: StatusOption[] = Object.values(DraftStatus).map((status) => ({
  value: draftStatusLabels[status],
  label: draftStatusLabels[status],
  tone: draftStatusTones[status],
}));

export const proposalActionChoices: StatusOption[] = Object.values(ProposalAction).map((action) => ({
  value: proposalActionLabels[action],
  label: proposalActionLabels[action],
  tone: proposalActionTones[action],
}));

export const proposalStateChoices: StatusOption[] = (Object.keys(proposalStateLabels) as Array<ProposalListState | ReviewOutcome>).map((state) => ({
  value: proposalStateLabels[state],
  label: proposalStateLabels[state],
  tone: proposalStateTones[state],
}));

export function draftLabel(status: string): string {
  return draftStatusLabels[status as DraftStatus] ?? status;
}

export function sourceLabel(source: ChangeSource): string {
  return changeSourceLabels[source];
}

export function outcomeLabel(outcome: ReviewOutcome | null): string {
  if (outcome === null) {
    return proposalStateLabels[ProposalListState.Open];
  }
  return proposalStateLabels[outcome];
}

export function draftTone(status: string): StatusTone {
  return draftStatusTones[status as DraftStatus] ?? StatusTone.Neutral;
}

export function proposalStateLabel(outcome: ReviewOutcome | null, outdated: boolean): string {
  if (outcome !== null) {
    return outcomeLabel(outcome);
  }
  return outdated ? proposalStateLabels[ProposalListState.Outdated] : proposalStateLabels[ProposalListState.Open];
}

export function proposalTone(outcome: ReviewOutcome | null, outdated: boolean): StatusTone {
  if (outcome === null) {
    return outdated ? StatusTone.Warn : StatusTone.Neutral;
  }
  return proposalStateTones[outcome];
}

export function actionLabel(action: string): string {
  return proposalActionLabels[action as ProposalAction] ?? action;
}

export function changeTypeLabel(value: string): string {
  return changeTypeLabels[value as ChangeType] ?? value;
}

export function actionTone(action: string): StatusTone {
  return proposalActionTones[action as ProposalAction] ?? StatusTone.Neutral;
}

export function queryList(value: string | string[] | undefined): string[] {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.map((item) => item.trim()).filter((item) => item.length > 0);
}

export function draftStatusFromLabel(label: string): string {
  return valueForLabel(draftStatusLabels, label);
}

export function changeSourceFromLabel(label: string): string {
  return valueForLabel(changeSourceLabels, label);
}

export function proposalActionFromLabel(label: string): string {
  return valueForLabel(proposalActionLabels, label);
}

export function proposalStateFromLabel(label: string): string {
  return valueForLabel(proposalStateLabels, label);
}
