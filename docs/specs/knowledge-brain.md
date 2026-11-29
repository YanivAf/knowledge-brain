# Knowledge Brain

## Problem

TaskFlow support relies on a knowledge base: help-center articles about the product. The product changes every week. Features are renamed, plan limits change, and old features disappear. Articles go stale faster than enablement can keep up.

Support needs an answer that stays true as the product changes. Enablement needs proposed edits, with a person accepting each one before it can affect an answer. A wrong answer is worse than no answer. A wrong article that goes live is the same kind of harm.

The provided starting point is 30 articles (`data/taskflow-kb-articles.json`) and 4 product changes (`data/taskflow-product-changes.csv`). CHG-004 corrects CHG-001. The notes do not name the articles they affect. Some articles overlap, and some are already out of date.

## Functional requirements

- Customer mode and Admin mode are two processes of the same application, started together, sharing one store. Customer mode is support: ask a question and see a cited answer or a knowledge gap. That process does not publish, edit, or poll. Admin mode is enablement: browse, search, read, and edit articles, submit a free-text product change, review proposals, and poll the changelog. A username entered on one process is that person's side, and the other process refuses it. Opening the admin process is what reaches those features.
- Answer a support question only from the knowledge base, cite the articles used, and use the latest approved version only.
- When the knowledge base lacks the information needed, decline and flag the knowledge gap. A single word that retrieves no section is not flagged. The chat asks what knowledge could not be retrieved.
- Load the provided articles into this system’s store.
- Receive product changes in two ways, and create proposals for both. The changelog is polled from the CSV, with no button, and a change is not processed twice. Enablement can also describe a change in free text.
- For every product change, find the affected articles and propose a new article, an update that shows the exact change, or a delete or archive. Every proposal explains why, and which product change triggered it.
- Enablement can browse, search, and read articles, and can edit an article by hand. The articles list starts with live articles only. Show only live includes archived articles when it is off. Each article row shows Live or Archived. Reset on a filtered table clears the filters and restores that table’s default.
- Proposals appear in a review queue with a before/after diff. The reviewer can accept, edit and accept, or reject, and can give a reason. Accepted text goes live immediately and affects later answers.
- Past accepts, rejects, and edits improve later proposals. Rejecting one kind of proposal changes a similar later product change so that it produces a better proposal.
- Every change to an article creates an article version. If the article changed after a proposal was drafted, the reviewer sees that the proposal is outdated, and the proposal does not overwrite the newer version.

Rollback of an article version is not required for this behavior. It is named in the design as later work.

## Non-functional requirements

- A reviewer starts both processes locally with `npm run dev` or `npm run dev:dockerized`. The provided data is loaded automatically into the shared store. The reviewer supplies their own model key.
- The latest approved version stays consistent. Draft proposals are invisible to answers. A product change is stored once. Publish fails when the proposal’s base version is no longer current.
- Library search and opening an article: p95 under 300ms. Retrieval for an answer: p95 under 200ms, and the chat shows a loading state while the server action runs. A cited answer or a knowledge gap: p95 under 8 seconds, and the answer text appears only after the quote check has accepted it. Saving a product change: p95 under 300ms. The proposal for a change on this corpus finishes within about a minute after that save. Opening a review diff: p95 under 500ms.
- The behavior is built for 30 articles. The same shape must still work for 1,000 articles and 50 product changes a week.
- The model, its base URL, and the key come from configuration, per flow. The key stays on the server. Anyone who clones the repository can run it with their own key.
- The repository follows ordinary production practice: the key is not in git, queries are parameterized, inputs have a size limit, a customer username can send a limited number of support questions per minute, the model cannot publish, and logs do not contain the key.
- Article versions, sections, and review decisions survive a restart. A failed model call publishes nothing and can be retried.
- Fifteen fixed support questions run from a script against a fresh database loaded from the provided articles and changelog. The script prints pass or fail, the kind of question, and the cited articles. A quote must be in the latest version of the cited article. A missing fact must be a decline. A proposal bonus runs after those fifteen and is printed separately.
- The model calls and the two flows emit structured logs and traces to the terminal. No separate monitoring service is required.
