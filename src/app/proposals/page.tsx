import { Alert, Anchor, Stack, Text, TextInput } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";
import Link from "next/link";
import { ClosedFilter } from "../closed-filter";
import { actionLabel, actionTone, proposalStateLabel, proposalTone } from "../change-status";
import { StatusPill } from "../status-pill";
import { readConfig } from "../../config";
import { PageTitle } from "../site-frame";
import { LiveFilters } from "../live-filters";
import { ProposalListState, proposalStateLabels } from "../../terms";
import { getArticleStore } from "../../store/runtime";

export const dynamic = "force-dynamic";

const kinds = ["New article", "Update", "Archive"];
const states = ["Open", "Outdated", "Approved", "Edited and approved", "Rejected"];

function kindValue(label: string): string {
  if (label === "New article") {
    return "new";
  }
  if (label === "Archive") {
    return "archive";
  }
  if (label === "Update") {
    return "update";
  }
  return label;
}

function stateValue(label: string): string {
  if (label === "Open") {
    return "open";
  }
  if (label === "Outdated") {
    return "outdated";
  }
  if (label === "Approved") {
    return "accept";
  }
  if (label === "Edited and approved") {
    return "edit_and_accept";
  }
  if (label === "Rejected") {
    return "reject";
  }
  return label;
}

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
    action: kind ? kindValue(kind) : "",
    productChangeId: changeId,
    state: state ? stateValue(state) : "",
  });
  return (
    <>
      <PageTitle title="Review proposals" />
      <LiveFilters action="/proposals">
        <input type="hidden" name="view" value="1" />
        <Stack gap="md">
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
                <TableHeader><ClosedFilter name="kind" label="Kind" options={kinds} defaultValue={kind} /></TableHeader>
                <TableHeader><TextInput name="changeId" aria-label="Change id" defaultValue={changeId} /></TableHeader>
                <TableHeader><ClosedFilter name="state" label="State" options={states} defaultValue={state} /></TableHeader>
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
      </LiveFilters>
      {listed.total === 0 ? (
        <Alert mt="md">{filtered ? "No proposals match those columns." : "No proposals yet."}</Alert>
      ) : null}
    </>
  );
}
