# Interface

Behavior of each screen stays in its spec. Words are in [the glossary](../glossary.md). The choice of Mantine is proposed in [decision 3](../decisions/0003-use-mantine-for-the-interface.md). Next.js, SQLite, and LangGraph stay in [decision 2](../decisions/0002-local-typescript-process-sqlite-and-langgraph.md).

## Place in the system

The Next.js pages are the only place a person sees the product. Mantine supplies the shell, the navigation, the tables, the inputs, and the buttons. A page still reads and writes through `ArticleStore`. It does not import Drizzle or a model client.

Customer mode is one chat. Admin mode is the library, product changes, review, and the article editor. The header stays visible and names the page.

## Library

The library table filters by article id, title, and category. Each column has its own filter. A filter applies when its value changes, after a short pause, so one burst of typing makes one request. The query runs in SQLite and returns those columns only, up to 1,000 rows, which is the size this table is built for. The page states how many rows matched. Question answering still searches section text. That search is not this table.

## Product changes

The product-change table lists what changed in TaskFlow. A column that shows an id is named for that id. The rows are sorted by published date, newest first. Each row shows the plans affected and whether the change was automatic or manual. The stored source already records that: the changelog is automatic, and a change typed on this page is manual. A manual change records the same published date and plans affected as a changelog row. The title opens that product change. Draft is whether a proposal was produced: queued, drafting, failed, saved, or no proposal. It is not the review state of a proposal. The proposals column opens Review proposals for that change when at least one proposal exists.

## Review proposals

The table lists proposals, newest stored first. Each column has its own filter, applied when the value changes after a short pause. The state filter starts on Open. A link from a product change leaves that filter empty. Show only open is the same choice: it is on when the state filter is Open, and choosing another state turns it off. A suggestion stays a changed part of one proposal. Kind is a pill: green for a new article, blue for an update, and red for an archive. On the proposal, every suggestion sits in one section, open by default, at the same level as the article text and the notes. The section title includes how many suggestions there are. That section opens and closes as a whole. Adopt is one button. It applies a suggestion when the whole changed block, including a multi-line block, is still together between the unchanged lines around it. After it is used, the button stays off for the rest of the visit. The disabled button explains that the suggestion was already adopted, or that it no longer applies because the article text changed. Save is the only write of the article. After a decision, the article is shown once. Red lines are proposal text that was not kept. Green lines are text the article has after review. The page names the article version before the proposal and the version after it, counted from 1 in the order they were saved. A new article has no version before it. Those versions are the same when the proposal was rejected. The live version links to the article and shows its number. Reviewer notes appear when the reviewer left any.
