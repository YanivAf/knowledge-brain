import { Anchor, Button, Group, Stack, Text, TextInput } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/table";
import Link from "next/link";
import { AskForm } from "./ask-form";
import { KeepFresh } from "../../components/keep-fresh";
import { readArticleListRevision, readCustomerHomeRevision } from "../../lib/reads";
import { articleListRevision, customerRevision } from "../../lib/revisions";
import { staleTime } from "../../lib/stale-time.constants";
import { CategoryFilter } from "../../components/category-filter";
import { FilterToolbar, LiveFilters } from "../../components/live-filters";
import { articleStatusChoices, articleStatusFromLabel, articleStatusLabels } from "../../business/articles/article-status";
import { queryList } from "../../business/proposals/change-status";
import { ArticleLiveState, ArticleStatusFilter, ShowOnlyLive } from "../../components/article-live-state";
import { StatusPill } from "../../components/status-pill";
import { StatusTone } from "../../business/terms";
import { PageTitle } from "../../components/site-frame";
import { readConfig } from "../../infra/config";
import { adminAlert, customerAlert } from "../../business/answers/notices";
import { getArticleStore } from "../../infra/store/get-article-store";
import { Notice } from "../../components/notice";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; title?: string; category?: string; tags?: string; live?: string; status?: string | string[]; error?: string; unavailable?: string }>;
}) {
  const config = readConfig();
  const params = await searchParams;
  if (config.mode === "customer") {
    const alert = customerAlert(params.error) ?? customerAlert(params.unavailable === "1" ? "unavailable" : undefined);
    const store = getArticleStore();
    const categories = store.listCategories();
    const top = store.topVisitedArticles();
    return (
      <>
        <KeepFresh
          queryKey={["customer-home"]}
          staleTime={staleTime.customer}
          read={readCustomerHomeRevision}
          readArg=""
          initialData={{ revision: customerRevision(categories, top) }}
        />
        <PageTitle title="Support chat" />
        {alert ? <Notice tone="warning">{alert}</Notice> : null}
        <Group align="flex-start" gap="xl">
          <AskForm maxLength={config.questionMaxChars} categories={categories} />
          <Stack gap="xs" flex="0 0 18rem">
            <Text fw={600}>Top visited articles</Text>
            {top.map((article) => (
              <Anchor key={article.id} href={article.url} target="_blank" rel="noreferrer">
                {article.title}
              </Anchor>
            ))}
          </Stack>
        </Group>
      </>
    );
  }

  const alert = adminAlert(params.unavailable === "1" ? "unavailable" : undefined);
  const id = params.id?.trim() ?? "";
  const title = params.title?.trim() ?? "";
  const category = params.category?.trim() ?? "";
  const tags = params.tags?.trim() ?? "";
  const requested = queryList(params.status);
  const showAllByToggle = params.live === "0";
  const status =
    requested.length > 0
      ? requested
      : showAllByToggle
        ? []
        : [articleStatusLabels.live];
  const live = status
    .map(articleStatusFromLabel)
    .filter((item): item is NonNullable<ReturnType<typeof articleStatusFromLabel>> => item !== null);
  const filtered = Boolean(id || title || category || tags || requested.length > 0 || params.live === "0");
  const store = getArticleStore();
  const categories = store.listCategories();
  const articleFilter = { id, title, category, tags, live };
  const listed = store.listArticles(articleFilter);
  return (
    <>
      <KeepFresh
        queryKey={["articles", id, title, category, tags, status.join(",")]}
        staleTime={staleTime.article}
        read={readArticleListRevision}
        readArg={articleFilter}
        initialData={{ revision: articleListRevision(listed.articles) }}
      />
      <PageTitle title="Articles" />
      {alert ? <Notice tone="warning">{alert}</Notice> : null}
      <LiveFilters
        action="/"
        defaultQuery={`live=1&status=${articleStatusLabels.live}`}
        atDefault={!id && !title && !category && !tags && status.length === 1 && status[0] === articleStatusLabels.live}
      >
        <ArticleLiveState initial={status}>
          <FilterToolbar filters={<ShowOnlyLive />}>
            <Button component={Link} href="/articles/new">New article</Button>
          </FilterToolbar>
          <Table withTableBorder>
          <TableHead>
            <TableRow>
              <TableHeader>Article</TableHeader>
              <TableHeader>Title</TableHeader>
              <TableHeader>Category</TableHeader>
              <TableHeader>Tags</TableHeader>
              <TableHeader style={{ minWidth: "6.75rem" }}>Status</TableHeader>
            </TableRow>
            <TableRow>
              <TableHeader><TextInput name="id" aria-label="Article" defaultValue={id} /></TableHeader>
              <TableHeader><TextInput name="title" aria-label="Title" defaultValue={title} /></TableHeader>
              <TableHeader><CategoryFilter categories={categories} defaultValue={category} /></TableHeader>
              <TableHeader><TextInput name="tags" aria-label="Tags" defaultValue={tags} /></TableHeader>
              <TableHeader style={{ minWidth: "6.75rem" }}>
                <ArticleStatusFilter options={articleStatusChoices} />
              </TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {listed.articles.map((article) => (
              <TableRow key={article.id}>
                <TableCell>{article.id}</TableCell>
                <TableCell><Anchor component={Link} href={`/articles/${article.id}`}>{article.title}</Anchor></TableCell>
                <TableCell>{article.category}</TableCell>
                <TableCell>{article.tags.join(", ")}</TableCell>
                <TableCell style={{ minWidth: "6.75rem", whiteSpace: "nowrap" }}>
                  <StatusPill tone={article.live ? StatusTone.Positive : StatusTone.Neutral}>{article.live ? "Live" : "Archived"}</StatusPill>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          </Table>
          <Text mt="md">
            {listed.articles.length === listed.total
              ? `${listed.total} articles`
              : `Showing ${listed.articles.length} of ${listed.total}. Narrow a column.`}
          </Text>
        </ArticleLiveState>
      </LiveFilters>
      {listed.total === 0 ? (
        <Text mt="md" size="sm" c="dimmed">
          {filtered
            ? "No articles match those columns."
            : status.length === 1 && status[0] === articleStatusLabels.live
              ? "No live articles."
              : "The knowledge base has no articles."}
        </Text>
      ) : null}
    </>
  );
}
