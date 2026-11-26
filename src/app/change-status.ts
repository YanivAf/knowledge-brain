import {
  ChangeSource,
  DraftStatus,
  ProposalAction,
  ProposalListState,
  ReviewOutcome,
  changeSourceLabels,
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

export const changeSourceOptions = optionLabels(changeSourceLabels);
export const draftStatusOptions = optionLabels(draftStatusLabels);
export const proposalActionOptions = optionLabels(proposalActionLabels);
export const proposalStateOptions = optionLabels(proposalStateLabels);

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

export function actionTone(action: string): StatusTone {
  return proposalActionTones[action as ProposalAction] ?? StatusTone.Neutral;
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
