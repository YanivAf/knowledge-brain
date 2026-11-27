import { Alert, Anchor, Button, Checkbox, Fieldset, Group, Paper, Stack, Text, Textarea, TextInput, Title } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";
import Link from "next/link";
import { ClosedFilter } from "../closed-filter";
import { changeSourceFromLabel, changeSourceOptions, draftLabel, draftStatusFromLabel, draftStatusOptions, draftTone, sourceLabel } from "../change-status";
import { StatusPill } from "../status-pill";
import { PageTitle } from "../site-frame";
import { readConfig } from "../../config";
import { getArticleStore } from "../../store/runtime";
import { LiveFilters } from "../live-filters";
import { saveChange } from "./actions";
import { ChangeTypeField } from "./change-type-field";
import { planOptions, plansText } from "./plans";

export const dynamic = "force-dynamic";

export default async function ChangesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; id?: string; title?: string; published?: string; plans?: string; source?: string; draft?: string }>;
}) {
  const config = readConfig();
  if (config.mode !== "admin") {
    return null;
  }
  const params = await searchParams;
  const id = params.id?.trim() ?? "";
  const title = params.title?.trim() ?? "";
  const published = params.published?.trim() ?? "";
  const plans = params.plans?.trim() ?? "";
  const source = params.source?.trim() ?? "";
  const draft = params.draft?.trim() ?? "";
  const filtered = Boolean(id || title || published || plans || source || draft);
  const listed = getArticleStore().listProductChangePage({
    id,
    title,
    publishedAt: published,
    plans,
    source: source ? changeSourceFromLabel(source) : "",
    status: draft ? draftStatusFromLabel(draft) : "",
  });
  return (
    <>
      <PageTitle title="Product changes" />
      <Stack gap="md">
        {params.saved ? <Alert>The product change is stored. A proposal is drafted after that.</Alert> : null}
        {params.error === "invalid" ? <Alert>Enter a title, a description, a change type, a published date, and at least one plan.</Alert> : null}
        <LiveFilters action="/changes">
          <Table withTableBorder>
            <TableHead>
              <TableRow>
                <TableHeader>Change id</TableHeader>
                <TableHeader>Title</TableHeader>
                <TableHeader>Published at</TableHeader>
                <TableHeader>Plans affected</TableHeader>
                <TableHeader>Source</TableHeader>
                <TableHeader>Draft</TableHeader>
                <TableHeader>Proposals</TableHeader>
              </TableRow>
              <TableRow>
                <TableHeader><TextInput name="id" aria-label="Change id" defaultValue={id} /></TableHeader>
                <TableHeader><TextInput name="title" aria-label="Title" defaultValue={title} /></TableHeader>
                <TableHeader><TextInput name="published" aria-label="Published at" defaultValue={published} /></TableHeader>
                <TableHeader><TextInput name="plans" aria-label="Plans affected" defaultValue={plans} /></TableHeader>
                <TableHeader><ClosedFilter name="source" label="Source" options={changeSourceOptions} defaultValue={source} /></TableHeader>
                <TableHeader><ClosedFilter name="draft" label="Draft" options={draftStatusOptions} defaultValue={draft} /></TableHeader>
                <TableHeader />
              </TableRow>
            </TableHead>
            <TableBody>
              {listed.changes.map((change) => (
                <TableRow key={change.id}>
                  <TableCell>{change.id}</TableCell>
                  <TableCell><Anchor component={Link} href={`/changes/${change.id}`}>{change.title}</Anchor></TableCell>
                  <TableCell>{change.publishedAt ?? ""}</TableCell>
                  <TableCell>{plansText(change.plansAffected)}</TableCell>
                  <TableCell>{sourceLabel(change.source)}</TableCell>
                  <TableCell>
                    <StatusPill tone={draftTone(change.status)}>{draftLabel(change.status)}</StatusPill>
                  </TableCell>
                  <TableCell>
                    {change.proposalCount > 0 ? (
                      <Anchor component={Link} href={`/proposals?changeId=${encodeURIComponent(change.id)}`}>Review proposals</Anchor>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Text mt="md">
            {listed.changes.length === listed.total
              ? `${listed.total} product changes`
              : `Showing ${listed.changes.length} of ${listed.total}. Narrow a column.`}
          </Text>
        </LiveFilters>
        {listed.total === 0 ? (
          <Alert>{filtered ? "No product changes match those columns." : "No product changes yet."}</Alert>
        ) : null}
        <Title order={3}>Manual product change</Title>
        <Paper withBorder p="md" radius="md">
          <form action={saveChange}>
            <Stack gap="sm">
              <TextInput id="title" name="title" label="Title" required maxLength={200} />
              <TextInput id="publishedAt" name="publishedAt" type="date" label="Published at" required />
              <ChangeTypeField />
              <Fieldset legend="Plans affected">
                <Group>
                  {planOptions.map((plan) => (
                    <Checkbox key={plan} name="plans" value={plan} label={plan} />
                  ))}
                </Group>
              </Fieldset>
              <Textarea id="description" name="description" label="What changed" required rows={6} maxLength={config.maxInputChars} />
              <Button type="submit" w="fit-content">Save product change</Button>
            </Stack>
          </form>
        </Paper>
      </Stack>
    </>
  );
}
