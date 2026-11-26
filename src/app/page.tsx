import { Alert, Anchor, Text, TextInput } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table";
import Link from "next/link";
import { AskForm } from "./ask-form";
import { CategoryFilter } from "./category-filter";
import { LiveFilters } from "./live-filters";
import { PageTitle } from "./site-frame";
import { readConfig } from "../config";
import { adminAlert, customerAlert } from "../notices";
import { getArticleStore } from "../store/runtime";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; title?: string; category?: string; error?: string; unavailable?: string }>;
}) {
  const config = readConfig();
  const params = await searchParams;
  if (config.mode === "customer") {
    const alert = customerAlert(params.error) ?? customerAlert(params.unavailable === "1" ? "unavailable" : undefined);
    return (
      <>
        <PageTitle title="Support chat" />
        {alert ? <Alert mb="md">{alert}</Alert> : null}
        <AskForm maxLength={config.questionMaxChars} />
      </>
    );
  }

  const alert = adminAlert(params.unavailable === "1" ? "unavailable" : undefined);
  const id = params.id?.trim() ?? "";
  const title = params.title?.trim() ?? "";
  const category = params.category?.trim() ?? "";
  const filtered = Boolean(id || title || category);
  const store = getArticleStore();
  const categories = store.listCategories();
  const listed = store.listArticles({ id, title, category });
  return (
    <>
      <PageTitle title="Library" />
      {alert ? <Alert mb="md">{alert}</Alert> : null}
      <LiveFilters action="/">
        <Table withTableBorder>
          <TableHead>
            <TableRow>
              <TableHeader>Article</TableHeader>
              <TableHeader>Title</TableHeader>
              <TableHeader>Category</TableHeader>
            </TableRow>
            <TableRow>
              <TableHeader><TextInput name="id" aria-label="Article" defaultValue={id} /></TableHeader>
              <TableHeader><TextInput name="title" aria-label="Title" defaultValue={title} /></TableHeader>
              <TableHeader><CategoryFilter categories={categories} defaultValue={category} /></TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {listed.articles.map((article) => (
              <TableRow key={article.id}>
                <TableCell>{article.id}</TableCell>
                <TableCell><Anchor component={Link} href={`/articles/${article.id}`}>{article.title}</Anchor></TableCell>
                <TableCell>{article.category}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Text mt="md">
            {listed.articles.length === listed.total
              ? `${listed.total} articles`
              : `Showing ${listed.articles.length} of ${listed.total}. Narrow a column.`}
          </Text>
      </LiveFilters>
      {listed.total === 0 ? (
        <Alert mt="md">{filtered ? "No articles match those columns." : "The knowledge base has no articles."}</Alert>
      ) : null}
    </>
  );
}
