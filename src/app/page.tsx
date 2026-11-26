import Link from "next/link";
import { readConfig } from "../config";
import { adminAlert, customerAlert } from "../notices";
import { getArticleStore } from "../store/runtime";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string; unavailable?: string }>;
}) {
  const config = readConfig();
  const params = await searchParams;
  if (config.mode === "customer") {
    const alert = customerAlert(params.error) ?? customerAlert(params.unavailable === "1" ? "unavailable" : undefined);
    return (
      <>
        {alert ? <p className="notice">{alert}</p> : null}
        <form action="/questions" method="post">
          <h1>Ask about TaskFlow</h1>
          <label htmlFor="question">Support question</label>
          <textarea id="question" name="question" rows={5} maxLength={config.maxInputChars} required />
          <button type="submit">Ask</button>
        </form>
      </>
    );
  }

  const alert = adminAlert(params.unavailable === "1" ? "unavailable" : undefined);
  const articles = getArticleStore().listArticles(params.q);
  return (
    <>
      <h1>Library</h1>
      {alert ? <p className="notice">{alert}</p> : null}
      <form action="/" method="get">
        <label htmlFor="q">Search articles</label>
        <input id="q" name="q" defaultValue={params.q ?? ""} />
        <button type="submit">Search</button>
      </form>
      {articles.length === 0 ? (
        <p className="notice">
          {params.q ? "No articles match that search." : "The knowledge base has no articles."}{" "}
          {params.q ? <Link href="/">Show the library</Link> : null}
        </p>
      ) : (
        articles.map((article) => (
          <article key={article.id}>
            <Link href={`/articles/${article.id}`}>{article.title}</Link>
            <div>{article.category}</div>
          </article>
        ))
      )}
    </>
  );
}
