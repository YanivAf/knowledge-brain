"use server";

import { redirect } from "next/navigation";
import { actorId } from "../../../../business/identity/session";
import { logRejected, logSaved } from "../../../../infra/log";

const file = "src/app/(admin)/proposals/[id]/actions.ts";
import { archivedArticleBody } from "../../../../business/proposals/archive.constants";
import { getArticleStore } from "../../../../infra/store/get-article-store";
import { savedReviewOutcome } from "../../../../business/articles/suggestion";

export async function reviewProposal(formData: FormData) {
  if (String(formData.get("decision") ?? "") === "reject") {
    return decideProposal(formData);
  }
  return saveReviewedArticle(formData);
}

export async function saveReviewedArticle(formData: FormData) {
  const proposalId = String(formData.get("proposalId") ?? "");
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal || proposal.decision) {
    logRejected(file, "review-proposal", proposal ? "already-decided" : "missing", { proposalId });
    redirect("/proposals");
  }
  const outdated = proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
  if (outdated || !proposal.articleId || !proposal.baseVersionId) {
    if (proposal.action !== "new" && proposal.articleId) {
      logRejected(file, "review-proposal", "conflict", { proposalId, articleId: proposal.articleId });
      redirect(`/proposals/${proposal.id}?error=conflict`);
    }
  }
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  if (title.length === 0) {
    logRejected(file, "review-proposal", "invalid", { proposalId, titleLength: 0 });
    redirect(`/proposals/${proposal.id}?error=invalid`);
  }
  if (body.trim().length === 0) {
    logRejected(file, "review-proposal", "invalid", { proposalId, bodyLength: 0 });
    redirect(`/proposals/${proposal.id}?error=invalid`);
  }
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const suggested = proposal.action === "archive" ? archivedArticleBody : proposal.proposedBody;
  const suggestedTitle = proposal.action === "new"
    ? (proposal.title || "New article")
    : (proposal.articleTitle ?? proposal.title ?? "");
  const outcome = savedReviewOutcome(suggested, body, suggestedTitle, title);
  const userId = await actorId();
  const result = proposal.action === "new" || !proposal.articleId || !proposal.baseVersionId
    ? store.publishNewArticle({
      proposalId: proposal.id,
      title,
      body,
      reason,
      outcome,
      proposedBody: proposal.proposedBody,
      userId,
    })
    : store.publishAcceptedProposal({
      proposalId: proposal.id,
      articleId: proposal.articleId,
      baseVersionId: proposal.baseVersionId,
      title,
      body,
      outcome,
      reason,
      proposedBody: proposal.proposedBody,
      userId,
    });
  if (!result.ok) {
    logRejected(file, "review-proposal", result.reason, { proposalId, userId, outcome });
  } else {
    logSaved(file, "review-proposal", { proposalId, userId, outcome, versionId: result.versionId });
  }
  redirect(result.ok ? "/proposals" : `/proposals/${proposal.id}?error=${result.reason}`);
}

export async function saveProposalNotes(formData: FormData) {
  const proposalId = String(formData.get("proposalId") ?? "");
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal || proposal.decision) {
    logRejected(file, "save-proposal-notes", proposal ? "already-decided" : "missing", { proposalId });
    redirect(proposal ? `/proposals/${proposal.id}` : "/proposals");
  }
  const notes = String(formData.get("reason") ?? "").trim();
  const userId = await actorId();
  const result = store.saveProposalNotes(proposal.id, notes, userId);
  if (!result.ok) {
    logRejected(file, "save-proposal-notes", result.reason, { proposalId, userId });
    redirect(`/proposals/${proposal.id}?error=${result.reason}`);
  }
  logSaved(file, "save-proposal-notes", { proposalId, userId });
  redirect(`/proposals/${proposal.id}`);
}

export async function decideProposal(formData: FormData) {
  const proposalId = String(formData.get("proposalId") ?? "");
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal || proposal.decision) {
    logRejected(file, "reject-proposal", proposal ? "already-decided" : "missing", { proposalId });
    redirect("/proposals");
  }
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim() || null;
  if (decision !== "reject") {
    logRejected(file, "reject-proposal", "unexpected-decision", { proposalId, decision });
    redirect(`/proposals/${proposal.id}`);
  }
  const userId = await actorId();
  const result = store.rejectProposal(proposal.id, reason, proposal.proposedBody, userId);
  if (!result.ok) {
    logRejected(file, "reject-proposal", result.reason, { proposalId, userId });
  } else {
    logSaved(file, "reject-proposal", { proposalId, userId });
  }
  redirect(result.ok ? "/proposals" : `/proposals/${proposal.id}?error=${result.reason}`);
}
