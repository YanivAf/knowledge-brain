"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { archivedArticleBody } from "../../../proposals/archive";
import { getArticleStore } from "../../../store/runtime";
import { savedReviewOutcome } from "../../suggestion";

export async function saveReviewedArticle(formData: FormData) {
  const config = readConfig();
  const proposalId = String(formData.get("proposalId") ?? "");
  if (config.mode !== "admin") {
    redirect("/");
  }
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal || proposal.decision) {
    redirect("/proposals");
  }
  const outdated = proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
  if (outdated || !proposal.articleId || !proposal.baseVersionId) {
    if (proposal.action !== "new" && proposal.articleId) {
      redirect(`/proposals/${proposal.id}?error=conflict`);
    }
  }
  const body = String(formData.get("body") ?? "");
  if (body.trim().length === 0) {
    redirect(`/proposals/${proposal.id}?error=invalid`);
  }
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const suggested = proposal.action === "archive" ? archivedArticleBody : proposal.proposedBody;
  const outcome = savedReviewOutcome(suggested, body);
  const result = proposal.action === "new" || !proposal.articleId || !proposal.baseVersionId
    ? store.publishNewArticle({
      proposalId: proposal.id,
      title: proposal.title || "New article",
      body,
      reason,
      outcome,
      proposedBody: proposal.proposedBody,
    })
    : store.publishAcceptedProposal({
      proposalId: proposal.id,
      articleId: proposal.articleId,
      baseVersionId: proposal.baseVersionId,
      body,
      outcome,
      reason,
      proposedBody: proposal.proposedBody,
    });
  redirect(result.ok ? "/proposals" : `/proposals/${proposal.id}?error=${result.reason}`);
}

export async function decideProposal(formData: FormData) {
  const config = readConfig();
  const proposalId = String(formData.get("proposalId") ?? "");
  if (config.mode !== "admin") {
    redirect("/");
  }
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal || proposal.decision) {
    redirect("/proposals");
  }
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim() || null;
  if (decision !== "reject") {
    redirect(`/proposals/${proposal.id}`);
  }
  const result = store.rejectProposal(proposal.id, reason, proposal.proposedBody);
  redirect(result.ok ? "/proposals" : `/proposals/${proposal.id}?error=${result.reason}`);
}
