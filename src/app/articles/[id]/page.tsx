import { Alert, Button, Group, Paper, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { CategoryField } from "../category-field";
import { TagField } from "../tag-field";
import { notFound } from "next/navigation";
import { readConfig } from "../../../config";
import { adminAlert } from "../../../notices";
import { PageTitle } from "../../site-frame";
import { getArticleStore } from "../../../store/runtime";
import { archivedArticleBody } from "../../../proposals/archive";
import { earlierArticleBody } from "../earlier-body";
import { archiveArticle, restoreArticle, saveArticle } from "./actions";
import { VersionChoice } from "./version-choice";

export const dynamic = "force-dynamic";

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; version?: string }>;
}) {
  if (readConfig().mode !== "admin") {
    notFound();
  }
  const { id } = await params;
  const store = getArticleStore();
  const article = store.getArticle(id);
  if (!article) {
    notFound();
  }
  const { error, version } = await searchParams;
  const versions = store.listVersions(id);
  const requested = version && version !== article.versionId ? version : null;
  if (requested && !versions.some((item) => item.id === requested)) {
    notFound();
  }
  const selectedId = requested ?? article.versionId;
  const latest = selectedId === article.versionId;
  const body = latest ? article.body : store.versionBody(selectedId) ?? "";
  const alert = adminAlert(error);
  const options = versions.map((item, index) => ({
    value: item.id,
    label: item.id === article.versionId ? `Version ${index + 1} · Latest · ${item.createdAt}` : `Version ${index + 1} · ${item.createdAt}`,
  }));
  const fields = (
    <Group align="flex-start" gap="lg">
      <Stack gap="sm" style={{ flex: "2 1 36rem" }}>
        <TextInput id="title" name="title" label="Title" defaultValue={article.title} required disabled={!latest} />
        <Textarea id="body" name="body" label="Article text" rows={24} defaultValue={body} required disabled={!latest} />
        {latest ? (
          <Group>
            <Button type="submit">Save article</Button>
            {article.body === archivedArticleBody ? (
              earlierArticleBody(versions, article.versionId, (versionId) => store.versionBody(versionId)) ? (
                <Button type="submit" form="restore-article" variant="default">Restore</Button>
              ) : null
            ) : (
              <Button type="submit" form="archive-article" variant="light" color="red">Archive</Button>
            )}
          </Group>
        ) : <Text c="dimmed" size="sm">Only the latest version can be edited.</Text>}
      </Stack>
      <Stack gap="sm" style={{ flex: "1 1 16rem" }}>
        <CategoryField id="article-category" category={article.category} suggestions={store.listCategories()} disabled={!latest} />
        <TagField id="article-tags" tags={article.tags} suggestions={store.listTags()} disabled={!latest} />
      </Stack>
    </Group>
  );
  return (
    <Stack gap="md">
      <PageTitle title={article.title} />
      {alert ? <Alert>{alert}</Alert> : null}
      <Group justify="space-between" align="flex-end">
        <Text>{article.id}</Text>
        <VersionChoice articleId={article.id} options={options} selectedId={selectedId} latestId={article.versionId} />
      </Group>
      {latest ? (
        <Paper withBorder p="md" radius="md">
          <form action={saveArticle}>
            <input type="hidden" name="articleId" value={article.id} />
            <input type="hidden" name="baseVersionId" value={article.versionId} />
            {fields}
          </form>
          {article.body === archivedArticleBody ? (
            <form id="restore-article" action={restoreArticle}>
              <input type="hidden" name="articleId" value={article.id} />
              <input type="hidden" name="baseVersionId" value={article.versionId} />
            </form>
          ) : (
            <form id="archive-article" action={archiveArticle}>
              <input type="hidden" name="articleId" value={article.id} />
              <input type="hidden" name="baseVersionId" value={article.versionId} />
            </form>
          )}
        </Paper>
      ) : <Paper withBorder p="md" radius="md">{fields}</Paper>}
    </Stack>
  );
}
