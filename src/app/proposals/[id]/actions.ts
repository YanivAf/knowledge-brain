"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { actorId } from "../../../identity";
import { logRejected, logSaved } from "../../../log";
import { archivedArticleBody } from "../../../proposals/archive";
import { getArticleStore } from "../../../store/runtime";
import { savedReviewOutcome } from "../../suggestion";

export async function saveReviewedArticle(formData: FormData) {
  const config = readConfig();
  const proposalId = String(formData.get("proposalId") ?? "");
  if (config.mode !== "admin") {
    logRejected("review-proposal", "wrong-mode", { proposalId, mode: config.mode });
    redirect("/");
  }
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal || proposal.decision) {
    logRejected("review-proposal", proposal ? "already-decided" : "missing", { proposalId });
    redirect("/proposals");
  }
  const outdated = proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
  if (outdated || !proposal.articleId || !proposal.baseVersionId) {
    if (proposal.action !== "new" && proposal.articleId) {
      logRejected("review-proposal", "conflict", { proposalId, articleId: proposal.articleId });
      redirect(`/proposals/${proposal.id}?error=conflict`);
    }
  }
  const body = String(formData.get("body") ?? "");
  if (body.trim().length === 0) {
    logRejected("review-proposal", "invalid", { proposalId, bodyLength: 0 });
    redirect(`/proposals/${proposal.id}?error=invalid`);
  }
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const suggested = proposal.action === "archive" ? archivedArticleBody : proposal.proposedBody;
  const outcome = savedReviewOutcome(suggested, body);
  const userId = await actorId();
  const result = proposal.action === "new" || !proposal.articleId || !proposal.baseVersionId
    ? store.publishNewArticle({
      proposalId: proposal.id,
      title: proposal.title || "New article",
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
      body,
      outcome,
      reason,
      proposedBody: proposal.proposedBody,
      userId,
    });
  if (!result.ok) {
    logRejected("review-proposal", result.reason, { proposalId, userId, outcome });
  } else {
    logSaved("review-proposal", { proposalId, userId, outcome, versionId: result.versionId });
  }
  redirect(result.ok ? "/proposals" : `/proposals/${proposal.id}?error=${result.reason}`);
}

export async function decideProposal(formData: FormData) {
  const config = readConfig();
  const proposalId = String(formData.get("proposalId") ?? "");
  if (config.mode !== "admin") {
    logRejected("reject-proposal", "wrong-mode", { proposalId, mode: config.mode });
    redirect("/");
  }
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal || proposal.decision) {
    logRejected("reject-proposal", proposal ? "already-decided" : "missing", { proposalId });
    redirect("/proposals");
  }
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim() || null;
  if (decision !== "reject") {
    logRejected("reject-proposal", "unexpected-decision", { proposalId, decision });
    redirect(`/proposals/${proposal.id}`);
  }
  const userId = await actorId();
  const result = store.rejectProposal(proposal.id, reason, proposal.proposedBody, userId);
  if (!result.ok) {
    logRejected("reject-proposal", result.reason, { proposalId, userId });
  } else {
    logSaved("reject-proposal", { proposalId, userId });
  }
  redirect(result.ok ? "/proposals" : `/proposals/${proposal.id}?error=${result.reason}`);
}
