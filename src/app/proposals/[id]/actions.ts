"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { getArticleStore } from "../../../store/runtime";

const archiveBody = "Archived. This article is no longer true.";

export async function decideProposal(formData: FormData) {
  const config = readConfig();
  const proposalId = String(formData.get("proposalId") ?? "");
  if (config.mode !== "admin") {
    redirect("/");
  }
  const store = getArticleStore();
  const proposal = store.getProposal(proposalId);
  if (!proposal) {
    redirect("/proposals");
  }
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const outdated = proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;

  if (decision === "reject") {
    const result = store.rejectProposal(proposal.id, reason, proposal.proposedBody);
    redirect(result.ok ? "/proposals" : `/proposals/${proposal.id}?error=${result.reason}`);
  }

  if (outdated || (decision !== "accept" && decision !== "edit_and_accept")) {
    redirect(`/proposals/${proposal.id}?error=conflict`);
  }

  const body = decision === "edit_and_accept"
    ? String(formData.get("body") ?? "").trim()
    : proposal.action === "archive" ? archiveBody : proposal.proposedBody;
  if (body.length === 0 || body.length > config.maxInputChars) {
    redirect(`/proposals/${proposal.id}?error=invalid`);
  }

  const outcome = decision === "edit_and_accept" ? "edit_and_accept" : "accept";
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
