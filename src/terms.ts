export enum ChangeSource {
  Feed = "feed",
  Manual = "manual",
}

export enum DraftStatus {
  Received = "received",
  Proposing = "proposing",
  Failed = "failed",
  NoProposal = "no_proposal",
  Proposed = "proposed",
}

export enum ProposalAction {
  New = "new",
  Update = "update",
  Archive = "archive",
}

export enum ReviewOutcome {
  Accept = "accept",
  EditAndAccept = "edit_and_accept",
  Reject = "reject",
}

export enum ProposalListState {
  Open = "open",
  Outdated = "outdated",
}

export enum StatusTone {
  Positive = "positive",
  Neutral = "neutral",
  Warn = "warn",
  Negative = "negative",
  Info = "info",
}

export const changeSourceLabels: Record<ChangeSource, string> = {
  [ChangeSource.Feed]: "Automatic",
  [ChangeSource.Manual]: "Manual",
};

export const draftStatusLabels: Record<DraftStatus, string> = {
  [DraftStatus.Received]: "Queued",
  [DraftStatus.Proposing]: "Drafting",
  [DraftStatus.Failed]: "Failed",
  [DraftStatus.NoProposal]: "No proposal",
  [DraftStatus.Proposed]: "Saved",
};

export const proposalActionLabels: Record<ProposalAction, string> = {
  [ProposalAction.New]: "New article",
  [ProposalAction.Update]: "Update",
  [ProposalAction.Archive]: "Archive",
};

export const proposalActionTones: Record<ProposalAction, StatusTone> = {
  [ProposalAction.New]: StatusTone.Positive,
  [ProposalAction.Update]: StatusTone.Info,
  [ProposalAction.Archive]: StatusTone.Negative,
};

export const draftStatusTones: Record<DraftStatus, StatusTone> = {
  [DraftStatus.Received]: StatusTone.Neutral,
  [DraftStatus.Proposing]: StatusTone.Neutral,
  [DraftStatus.Failed]: StatusTone.Negative,
  [DraftStatus.NoProposal]: StatusTone.Neutral,
  [DraftStatus.Proposed]: StatusTone.Positive,
};

export const proposalStateTones: Record<ProposalListState | ReviewOutcome, StatusTone> = {
  [ProposalListState.Open]: StatusTone.Neutral,
  [ProposalListState.Outdated]: StatusTone.Warn,
  [ReviewOutcome.Accept]: StatusTone.Positive,
  [ReviewOutcome.EditAndAccept]: StatusTone.Positive,
  [ReviewOutcome.Reject]: StatusTone.Negative,
};

export const proposalStateLabels: Record<ProposalListState | ReviewOutcome, string> = {
  [ProposalListState.Open]: "Open",
  [ProposalListState.Outdated]: "Outdated",
  [ReviewOutcome.Accept]: "Approved",
  [ReviewOutcome.EditAndAccept]: "Edited and approved",
  [ReviewOutcome.Reject]: "Rejected",
};

export function valueForLabel(labels: Record<string, string>, label: string): string {
  const found = Object.entries(labels).find(([, text]) => text === label);
  return found?.[0] ?? label;
}

export function optionLabels(labels: Record<string, string>): string[] {
  return Object.values(labels);
}
