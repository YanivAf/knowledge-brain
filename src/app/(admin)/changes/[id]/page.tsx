import { Anchor, Stack, Text } from "@mantine/core";
import { SubmitButton } from "../../../../components/submit-button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../../../components/table";
import Link from "next/link";
import { notFound } from "next/navigation";
import { draftLabel, draftTone, sourceLabel } from "../../../../business/proposals/change-status";
import { changeTypeLabel } from "../../../../business/proposals/change-status";
import { StatusPill } from "../../../../components/status-pill";
import { DraftStatus } from "../../../../business/terms";
import { PageTitle } from "../../../../components/site-frame";
import { getArticleStore } from "../../../../infra/store/get-article-store";
import { FreshForm } from "../../../../components/fresh-form";
import { readChangeRevision } from "../../../../lib/reads";
import { staleTime } from "../../../../lib/stale-time.constants";
import { LocalTime } from "../../../../components/local-time";
import { retryChange } from "../actions";
import { Notice } from "../../../../components/notice";
import { plansText } from "../../../../business/changes/plans";

export const dynamic = "force-dynamic";

export default async function ChangePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const store = getArticleStore();
  const change = store.getProductChange(id);
  const proposals = store.proposalCount(id);
  if (!change) {
    notFound();
  }
  return (
    <Stack gap="md">
      <PageTitle title={change.title} />
      {error === "conflict" ? <Notice tone="warning">This product change is no longer failed, so it was not retried.</Notice> : null}
      <Table withTableBorder>
        <TableBody>
          <TableRow>
            <TableHeader>Change id</TableHeader>
            <TableCell>{change.id}</TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Title</TableHeader>
            <TableCell>{change.title}</TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Published at</TableHeader>
            <TableCell>{change.publishedAt ? <LocalTime value={change.publishedAt} /> : ""}</TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Plans affected</TableHeader>
            <TableCell>{plansText(change.plansAffected)}</TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Source</TableHeader>
            <TableCell>{sourceLabel(change.source)}</TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Change type</TableHeader>
            <TableCell>{changeTypeLabel(change.changeType)}</TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Drafting status</TableHeader>
            <TableCell>
              <Stack gap={6}>
                <StatusPill tone={draftTone(change.status)}>{draftLabel(change.status)}</StatusPill>
                {change.status === DraftStatus.Failed ? (
                  <FreshForm
                    action={retryChange}
                    queryKey={["change", change.id]}
                    staleTime={staleTime.changes}
                    read={readChangeRevision}
                    readArg={change.id}
                    initialData={{ revision: change.status }}
                    field="status"
                    conflictHref={`/changes/${change.id}?error=conflict`}
                  >
                    <input type="hidden" name="id" value={change.id} />
                    <input type="hidden" name="status" value={change.status} />
                    <SubmitButton variant="default" size="xs">Retry</SubmitButton>
                  </FreshForm>
                ) : null}
              </Stack>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>By</TableHeader>
            <TableCell>
              <Stack gap={2}>
                {change.username ? <Text size="sm">{change.username}</Text> : null}
                {change.retryUsername ? <Text size="sm">{`Retry ${change.retryUsername}`}</Text> : null}
              </Stack>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Proposals</TableHeader>
            <TableCell>
              {proposals > 0 ? (
                <Anchor component={Link} href={`/proposals?changeId=${encodeURIComponent(change.id)}`}>Review proposals</Anchor>
              ) : null}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <Text style={{ whiteSpace: "pre-wrap" }}>{change.description}</Text>
      {change.description.length === 0 ? <Notice tone="warning">This product change has no description.</Notice> : null}
    </Stack>
  );
}
