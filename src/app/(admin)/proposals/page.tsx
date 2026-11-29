import { Anchor, Stack, Text, TextInput } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/table";
import Link from "next/link";
import { actionLabel, actionTone, proposalActionChoices, proposalActionFromLabel, proposalStateChoices, proposalStateFromLabel, proposalStateLabel, proposalTone, queryList } from "../../../business/proposals/change-status";
import { StatusFilter } from "../../../components/status-filter";
import { StatusPill } from "../../../components/status-pill";
import { PageTitle } from "../../../components/site-frame";
import { FilterToolbar, LiveFilters } from "../../../components/live-filters";
import { ProposalOpenState, ShowOnlyOpen, StateFilter } from "../../../components/proposal-open-state";
import { ProposalListState, proposalStateLabels } from "../../../business/terms";
import { getArticleStore } from "../../../infra/store/get-article-store";
import { KeepFresh } from "../../../components/keep-fresh";
import { readProposalListRevision } from "../../../lib/reads";
import { proposalListRevision } from "../../../lib/revisions";
import { staleTime } from "../../../lib/stale-time.constants";

export const dynamic = "force-dynamic";

export default async function ProposalsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; proposalId?: string; title?: string; articleId?: string; kind?: string | string[]; changeId?: string; state?: string | string[] }>;
}) {
  const params = await searchParams;
  const proposalId = params.proposalId?.trim() ?? "";
  const title = params.title?.trim() ?? "";
  const articleId = params.articleId?.trim() ?? "";
  const kind = queryList(params.kind);
  const changeId = params.changeId?.trim() ?? "";
  const requested = queryList(params.state);
  const fromProductChange = changeId.length > 0 && params.view !== "1" && requested.length === 0;
  const state = requested.length > 0 || params.view === "1" || fromProductChange
    ? requested
    : [proposalStateLabels[ProposalListState.Open]];
  const filtered = Boolean(proposalId || title || articleId || kind.length > 0 || changeId || requested.length > 0 || params.view === "1");
  const proposalFilter = {
    proposalId,
    title,
    articleId,
    action: kind.map(proposalActionFromLabel),
    productChangeId: changeId,
    state: state.map(proposalStateFromLabel),
  };
  const listed = getArticleStore().listReviewProposals(proposalFilter);
  return (
    <>
      <KeepFresh
        queryKey={["proposals", proposalId, title, articleId, kind.join(","), changeId, state.join(",")]}
        staleTime={staleTime.proposal}
        read={readProposalListRevision}
        readArg={proposalFilter}
        initialData={{ revision: proposalListRevision(listed.proposals) }}
      />
      <PageTitle title="Review proposals" />
      <LiveFilters
        action="/proposals"
        defaultQuery={`view=1&state=${proposalStateLabels[ProposalListState.Open]}`}
        atDefault={!proposalId && !title && !articleId && kind.length === 0 && !changeId && state.length === 1 && state[0] === proposalStateLabels[ProposalListState.Open]}
      >
        <input type="hidden" name="view" value="1" />
        <ProposalOpenState initial={state}>
        <Stack gap="md">
          <FilterToolbar filters={<ShowOnlyOpen />} />
          <Table withTableBorder>
            <TableHead>
              <TableRow>
                <TableHeader>Proposal id</TableHeader>
                <TableHeader>Proposal reason</TableHeader>
                <TableHeader>Proposal kind</TableHeader>
                <TableHeader>Article id</TableHeader>
                <TableHeader>Change id</TableHeader>
                <TableHeader>Status</TableHeader>
              </TableRow>
              <TableRow>
                <TableHeader><TextInput name="proposalId" aria-label="Proposal id" defaultValue={proposalId} /></TableHeader>
                <TableHeader><TextInput name="title" aria-label="Proposal reason" defaultValue={title} /></TableHeader>
                <TableHeader><StatusFilter name="kind" label="Proposal kind" options={proposalActionChoices} defaultValue={kind} /></TableHeader>
                <TableHeader><TextInput name="articleId" aria-label="Article id" defaultValue={articleId} /></TableHeader>
                <TableHeader><TextInput name="changeId" aria-label="Change id" defaultValue={changeId} /></TableHeader>
                <TableHeader><StateFilter options={proposalStateChoices} /></TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {listed.proposals.map((proposal) => {
                const outdated = proposal.outcome === null && proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
                return (
                  <TableRow key={proposal.id}>
                    <TableCell>{proposal.id}</TableCell>
                    <TableCell>
                      <Anchor component={Link} href={`/proposals/${proposal.id}`}>{proposal.why}</Anchor>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={actionTone(proposal.action)}>{actionLabel(proposal.action)}</StatusPill>
                    </TableCell>
                    <TableCell>{proposal.articleId}</TableCell>
                    <TableCell>{proposal.productChangeId}</TableCell>
                    <TableCell>
                      <StatusPill tone={proposalTone(proposal.outcome, outdated)}>{proposalStateLabel(proposal.outcome, outdated)}</StatusPill>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <Text>
            {listed.proposals.length === listed.total
              ? `${listed.total} proposals`
              : `Showing ${listed.proposals.length} of ${listed.total}. Narrow a column.`}
          </Text>
        </Stack>
        </ProposalOpenState>
      </LiveFilters>
      {listed.total === 0 ? (
        <Text mt="md" size="sm" c="dimmed">{filtered ? "No proposals match those columns." : "No proposals yet."}</Text>
      ) : null}
    </>
  );
}
