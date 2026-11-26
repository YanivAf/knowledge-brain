import { Alert, Anchor, Stack, Text, TextInput } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";
import Link from "next/link";
import { ClosedFilter } from "../closed-filter";
import { actionLabel, actionTone, proposalActionFromLabel, proposalActionOptions, proposalStateFromLabel, proposalStateLabel, proposalStateOptions, proposalTone } from "../change-status";
import { StatusPill } from "../status-pill";
import { readConfig } from "../../config";
import { PageTitle } from "../site-frame";
import { LiveFilters } from "../live-filters";
import { ProposalOpenState, ShowOnlyOpen, StateFilter } from "../proposal-open-state";
import { ProposalListState, proposalStateLabels } from "../../terms";
import { getArticleStore } from "../../store/runtime";

export const dynamic = "force-dynamic";

export default async function ProposalsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; title?: string; kind?: string; changeId?: string; state?: string }>;
}) {
  const config = readConfig();
  if (config.mode !== "admin") {
    return null;
  }
  const params = await searchParams;
  const title = params.title?.trim() ?? "";
  const kind = params.kind?.trim() ?? "";
  const changeId = params.changeId?.trim() ?? "";
  const requested = params.state?.trim() ?? "";
  const fromProductChange = changeId.length > 0 && params.view !== "1" && requested.length === 0;
  const state = requested.length > 0 || params.view === "1" || fromProductChange
    ? requested
    : proposalStateLabels[ProposalListState.Open];
  const filtered = Boolean(title || kind || changeId || requested || params.view === "1");
  const listed = getArticleStore().listReviewProposals({
    title,
    action: kind ? proposalActionFromLabel(kind) : "",
    productChangeId: changeId,
    state: state ? proposalStateFromLabel(state) : "",
  });
  return (
    <>
      <PageTitle title="Review proposals" />
      <LiveFilters action="/proposals">
        <input type="hidden" name="view" value="1" />
        <ProposalOpenState initial={state}>
        <Stack gap="md">
          <ShowOnlyOpen />
          <Table withTableBorder>
            <TableHead>
              <TableRow>
                <TableHeader>Proposal</TableHeader>
                <TableHeader>Kind</TableHeader>
                <TableHeader>Change id</TableHeader>
                <TableHeader>State</TableHeader>
              </TableRow>
              <TableRow>
                <TableHeader><TextInput name="title" aria-label="Proposal" defaultValue={title} /></TableHeader>
                <TableHeader><ClosedFilter name="kind" label="Kind" options={proposalActionOptions} defaultValue={kind} /></TableHeader>
                <TableHeader><TextInput name="changeId" aria-label="Change id" defaultValue={changeId} /></TableHeader>
                <TableHeader><StateFilter options={proposalStateOptions} /></TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {listed.proposals.map((proposal) => {
                const outdated = proposal.outcome === null && proposal.articleId !== null && proposal.baseVersionId !== proposal.currentVersionId;
                return (
                  <TableRow key={proposal.id}>
                    <TableCell>
                      <Anchor component={Link} href={`/proposals/${proposal.id}`}>{proposal.title || proposal.articleId}</Anchor>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={actionTone(proposal.action)}>{actionLabel(proposal.action)}</StatusPill>
                    </TableCell>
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
        <Alert mt="md">{filtered ? "No proposals match those columns." : "No proposals yet."}</Alert>
      ) : null}
    </>
  );
}
