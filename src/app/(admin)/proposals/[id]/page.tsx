import { Anchor, Stack, Text, TextInput, Title } from "@mantine/core";
import { SubmitButton } from "../../../../components/submit-button";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../../../components/table";
import { notFound } from "next/navigation";
import { actionLabel, actionTone, proposalStateLabel, proposalTone } from "../../../../business/proposals/change-status";
import { StatusPill } from "../../../../components/status-pill";
import { archivedArticleBody } from "../../../../business/proposals/archive.constants";
import { PageTitle } from "../../../../components/site-frame";
import { getArticleStore } from "../../../../infra/store/get-article-store";
import type { StoredVersion } from "../../../../infra/store/article-store.types";
import { publishedAgainstProposal, suggestionHunks } from "../../../../business/articles/suggestion";
import { DiffView } from "../../../../components/diff-view";
import { ReviewOutcome } from "../../../../business/terms";
import { FreshForm } from "../../../../components/fresh-form";
import { readProposalRevision } from "../../../../lib/reads";
import { staleTime } from "../../../../lib/stale-time.constants";
import { saveProposalNotes } from "./actions";
import { ProposalReview } from "./proposal-review";
import { Notice } from "../../../../components/notice";

export const dynamic = "force-dynamic";

function versionHref(articleId: string, versionId: string, latestId: string | null): string {
  if (versionId === latestId) {
    return `/articles/${articleId}`;
  }
  return `/articles/${articleId}?version=${versionId}`;
}

function VersionRef({
  articleId,
  versionId,
  versions,
  latestId,
}: {
  articleId: string | null;
  versionId: string | null;
  versions: StoredVersion[];
  latestId: string | null;
}) {
  const number = versionNumber(versions, versionId);
  if (!articleId || !versionId || number === null) {
    return "No article";
  }
  return <Anchor component={Link} href={versionHref(articleId, versionId, latestId)}>{`Version ${number}`}</Anchor>;
}

function versionNumber(versions: StoredVersion[], versionId: string | null): number | null {
  if (!versionId) {
    return null;
  }
  const index = versions.findIndex((version) => version.id === versionId);
  return index < 0 ? null : index + 1;
}

export default async function ProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const proposal = getArticleStore().getProposal(id);
  if (!proposal) {
    notFound();
  }
  const { error } = await searchParams;
  const decision = proposal.decision;
  const outdated = decision === null && proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
  const before = proposal.action === "new" ? "" : proposal.currentBody ?? "";
  const after = proposal.action === "archive" ? archivedArticleBody : proposal.proposedBody;
  const reviewTitle = proposal.action === "new"
    ? (proposal.title || "New article")
    : (proposal.articleTitle ?? proposal.title ?? "");
  const hunks = decision ? [] : suggestionHunks(before, after);
  const store = getArticleStore();
  const proposalText = decision?.proposedBody ?? proposal.proposedBody;
  const rejected = decision?.outcome === ReviewOutcome.Reject;
  const publishedText = rejected
    ? (proposal.baseVersionId ? store.versionBody(proposal.baseVersionId) ?? "" : "")
    : decision?.keptBody ?? proposalText;
  const articleLines = decision ? publishedAgainstProposal(proposalText, publishedText) : [];
  const versionBefore = proposal.baseVersionId;
  const versionAfter = !decision
    ? null
    : rejected
      ? versionBefore
      : store.publishedVersionId(versionBefore, decision.keptBody ?? "");
  const articleId = proposal.articleId ?? (versionAfter ? store.articleIdForVersion(versionAfter) : null);
  const versions = articleId ? store.listVersions(articleId) : [];
  const liveVersionId = articleId ? store.getArticle(articleId)?.versionId ?? null : null;
  const liveNumber = versionNumber(versions, liveVersionId);
  const marked = articleLines.some((line) => line.kind !== "same");
  return (
    <Stack gap="md">
      <PageTitle title={proposal.why || "Review proposals"} />
      <Text>{proposal.id}</Text>
      <Table withTableBorder>
        <TableBody>
          <TableRow>
            <TableHeader>Status</TableHeader>
            <TableCell>
              <StatusPill tone={proposalTone(decision?.outcome ?? null, outdated)}>{proposalStateLabel(decision?.outcome ?? null, outdated)}</StatusPill>
            </TableCell>
          </TableRow>
          {decision?.username ? (
            <TableRow>
              <TableHeader>Reviewed by</TableHeader>
              <TableCell>{decision.username}</TableCell>
            </TableRow>
          ) : null}
          {decision?.reason ? (
            <TableRow>
              <TableHeader>Reviewer notes</TableHeader>
              <TableCell>{decision.reason}</TableCell>
            </TableRow>
          ) : null}
          <TableRow>
            <TableHeader>Proposal kind</TableHeader>
            <TableCell>
              <StatusPill tone={actionTone(proposal.action)}>{actionLabel(proposal.action)}</StatusPill>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Change id</TableHeader>
            <TableCell>
              <Anchor component={Link} href={`/changes/${proposal.productChangeId}`}>{proposal.productChangeId}</Anchor>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Affected article</TableHeader>
            <TableCell>
              {articleId
                ? `${proposal.articleTitle ?? proposal.title ?? "No article"} (${articleId})`
                : proposal.articleTitle ?? proposal.title ?? "No article"}
            </TableCell>
          </TableRow>
          {articleId && versionBefore ? (
            <TableRow>
              <TableHeader>Version before</TableHeader>
              <TableCell><VersionRef articleId={articleId} versionId={versionBefore} versions={versions} latestId={liveVersionId} /></TableCell>
            </TableRow>
          ) : decision ? (
            <TableRow>
              <TableHeader>Version before</TableHeader>
              <TableCell>No article</TableCell>
            </TableRow>
          ) : null}
          {decision ? (
            <TableRow>
              <TableHeader>Version after</TableHeader>
              <TableCell><VersionRef articleId={articleId} versionId={versionAfter} versions={versions} latestId={liveVersionId} /></TableCell>
            </TableRow>
          ) : null}
          {articleId && liveNumber !== null ? (
            <TableRow>
              <TableHeader>Live version</TableHeader>
              <TableCell>
                <Anchor component={Link} href={`/articles/${articleId}`}>Version {liveNumber}</Anchor>
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
      {decision ? (
        <Stack gap="xs">
          <Title order={3}>Article after review</Title>
          {marked ? <Text size="sm">Red is proposal text that was not kept. Green is text the article has after review.</Text> : null}
          <DiffView lines={articleLines} />
        </Stack>
      ) : (
        <>
          {outdated ? <Notice tone="warning">This suggestion is outdated. The article changed after it was drafted, so it cannot be approved.</Notice> : null}
          {error === "conflict" ? <Notice tone="warning">Nothing was written. The article is no longer the version this suggestion used.</Notice> : null}
          {error === "already_decided" ? <Notice tone="warning">This suggestion was already decided.</Notice> : null}
          {error === "invalid" ? <Notice tone="danger">Enter an article title and text.</Notice> : null}
          {hunks.length === 0 ? <Notice tone="warning">No rows differ from the current article.</Notice> : null}
          {outdated ? (
            <FreshForm
              action={saveProposalNotes}
              queryKey={["proposal", proposal.id]}
              staleTime={staleTime.proposal}
              read={readProposalRevision}
              readArg={proposal.id}
              initialData={{ revision: `${proposal.baseVersionId ?? ""}:0` }}
              field="revision"
              conflictHref={`/proposals/${proposal.id}?error=conflict`}
            >
              <input type="hidden" name="proposalId" value={proposal.id} />
              <input type="hidden" name="revision" value={`${proposal.baseVersionId ?? ""}:0`} />
              <TextInput name="reason" label="Reviewer notes" defaultValue={proposal.notes ?? ""} />
              {proposal.notesUsername ? <Text size="sm" mt="xs">Notes saved by {proposal.notesUsername}</Text> : null}
              <SubmitButton color="blue" mt="sm">Save notes</SubmitButton>
            </FreshForm>
          ) : (
            <ProposalReview
              proposalId={proposal.id}
              revision={`${proposal.baseVersionId ?? ""}:0`}
              title={reviewTitle}
              before={before}
              after={after}
              hunks={hunks}
            />
          )}
        </>
      )}
    </Stack>
  );
}
