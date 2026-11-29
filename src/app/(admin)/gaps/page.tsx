import { Button, Stack, Text } from "@mantine/core";
import Link from "next/link";
import { getArticleStore } from "../../../infra/store/get-article-store";
import { GapStatus, gapKindLabels } from "../../../business/terms";
import { FilterToolbar, LiveFilters } from "../../../components/live-filters";
import { PageTitle } from "../../../components/site-frame";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/table";
import { KeepFresh } from "../../../components/keep-fresh";
import { readGapRevisions } from "../../../lib/reads";
import { gapRevision } from "../../../lib/revisions";
import { staleTime } from "../../../lib/stale-time.constants";
import { LocalTime } from "../../../components/local-time";
import { HideResolved } from "./hide-resolved";
import { hidesResolved } from "./list-query";
import { GapStatusField } from "./status-field";
import { Notice } from "../../../components/notice";

export const dynamic = "force-dynamic";

export default async function GapsPage({
  searchParams,
}: {
  searchParams: Promise<{ hideResolved?: string; error?: string }>;
}) {
  const params = await searchParams;
  const hideResolved = hidesResolved(params.hideResolved);
  const stored = getArticleStore().listGaps();
  const revision = gapRevision(stored);
  const gaps = stored.filter((gap) => !hideResolved || gap.status !== GapStatus.Resolved);
  return (
    <Stack gap="md">
      <KeepFresh
        queryKey={["gaps"]}
        staleTime={staleTime.gaps}
        read={readGapRevisions}
        readArg=""
        initialData={{ revision }}
      />
      <PageTitle title="Gaps" />
      {params.error === "conflict" ? <Notice tone="warning">This gap status changed. The list shows the current status.</Notice> : null}
      <Text>
        These gaps are missing knowledge. A single word is not listed. Write the missing article, or open an existing one and add the text or tags a later answer should use.
      </Text>
      <LiveFilters action="/gaps" defaultQuery="hideResolved=1" atDefault={hideResolved}>
        <FilterToolbar filters={<HideResolved hidden={hideResolved} />}>
          <Button component={Link} href="/articles/new">New article</Button>
          <Button component={Link} href="/" variant="default">Edit an article</Button>
        </FilterToolbar>
      </LiveFilters>
      {gaps.length === 0 ? <Text size="sm" c="dimmed">No gaps to show.</Text> : (
        <Table withTableBorder>
          <TableHead>
            <TableRow>
              <TableHeader>Gap</TableHeader>
              <TableHeader>Kind</TableHeader>
              <TableHeader>Asked</TableHeader>
              <TableHeader>Status</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {gaps.map((gap) => (
              <TableRow key={gap.id}>
                <TableCell>{gap.question}</TableCell>
                <TableCell>{gapKindLabels[gap.kind]}</TableCell>
                <TableCell>
                  <Stack gap={2}>
                    <LocalTime value={gap.createdAt} />
                    {gap.username ? <Text size="xs" c="dimmed">{gap.username}</Text> : null}
                  </Stack>
                </TableCell>
                <TableCell><GapStatusField id={gap.id} status={gap.status} hideResolved={hideResolved} gapRevision={revision} statusBy={gap.statusUsername} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Stack>
  );
}
