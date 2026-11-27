import { Alert, Anchor, Button, Stack, Text } from "@mantine/core";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../table";
import Link from "next/link";
import { notFound } from "next/navigation";
import { draftLabel, draftTone, sourceLabel } from "../../change-status";
import { changeTypeLabel } from "../../../proposals/learning";
import { StatusPill } from "../../status-pill";
import { DraftStatus } from "../../../terms";
import { PageTitle } from "../../site-frame";
import { readConfig } from "../../../config";
import { getArticleStore } from "../../../store/runtime";
import { retryChange } from "../actions";
import { plansText } from "../plans";

export const dynamic = "force-dynamic";

export default async function ChangePage({ params }: { params: Promise<{ id: string }> }) {
  if (readConfig().mode !== "admin") {
    notFound();
  }
  const { id } = await params;
  const store = getArticleStore();
  const change = store.getProductChange(id);
  const proposals = store.proposalCount(id);
  if (!change) {
    notFound();
  }
  return (
    <Stack gap="md">
      <PageTitle title={change.title} />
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
            <TableCell>{change.publishedAt ?? ""}</TableCell>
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
            <TableHeader>Type</TableHeader>
            <TableCell>{changeTypeLabel(change.changeType)}</TableCell>
          </TableRow>
          <TableRow>
            <TableHeader>Draft</TableHeader>
            <TableCell>
              <Stack gap={6}>
                <StatusPill tone={draftTone(change.status)}>{draftLabel(change.status)}</StatusPill>
                {change.status === DraftStatus.Failed ? (
                  <form action={retryChange}>
                    <input type="hidden" name="id" value={change.id} />
                    <Button type="submit" variant="default" size="xs">Retry</Button>
                  </form>
                ) : null}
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
      {change.description.length === 0 ? <Alert>This product change has no description.</Alert> : null}
    </Stack>
  );
}
