import { Alert, Button, Stack, Text, Textarea, TextInput, Title } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../table";
import { notFound } from "next/navigation";
import { readConfig } from "../../../config";
import { adminAlert } from "../../../notices";
import { PageTitle } from "../../site-frame";
import { getArticleStore } from "../../../store/runtime";
import { saveArticle } from "./actions";

export const dynamic = "force-dynamic";

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  if (readConfig().mode !== "admin") {
    notFound();
  }
  const { id } = await params;
  const article = getArticleStore().getArticle(id);
  if (!article) {
    notFound();
  }
  const { error } = await searchParams;
  const alert = adminAlert(error);
  const versions = getArticleStore().listVersions(id);
  return (
    <Stack gap="md">
      <PageTitle title={article.title} />
      <Text>{article.id}</Text>
      {alert ? <Alert>{alert}</Alert> : null}
      <form action={saveArticle}>
        <Stack gap="sm">
          <input type="hidden" name="articleId" value={article.id} />
          <input type="hidden" name="baseVersionId" value={article.versionId} />
          <TextInput id="title" name="title" label="Title" defaultValue={article.title} required />
          <TextInput id="category" name="category" label="Category" defaultValue={article.category} required />
          <TextInput id="tags" name="tags" label="Tags, separated by commas" defaultValue={article.tags.join(", ")} />
          <Textarea id="body" name="body" label="Article text" rows={24} defaultValue={article.body} required />
          <Button type="submit" w="fit-content">Save article</Button>
        </Stack>
      </form>
      <Title order={3}>Versions</Title>
      <Table withTableBorder>
        <TableHead>
          <TableRow>
            <TableHeader>Version</TableHeader>
            <TableHeader>Saved</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {versions.map((version) => (
            <TableRow key={version.id}>
              <TableCell>{version.id === article.versionId ? "Current" : "Older"}</TableCell>
              <TableCell>{version.createdAt}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Stack>
  );
}
