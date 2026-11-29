# Knowledge Brain

A support knowledge base for TaskFlow. Support agents ask questions and receive answers grounded in the **latest approved article versions**, with citations—or a clear decline when the knowledge base cannot support an answer.

Product changes from a changelog or manual input are turned into proposed article changes. Enablement reviews the diffs before anything is published.

## Getting started

Requirements: Node.js, npm, and a model API key.

```bash
cp .env.example .env
# Set MODEL_KEY in .env

npm install
npm run dev
```

The application runs in two modes:

- Customer: http://127.0.0.1:3000
- Admin: http://127.0.0.1:3001

Both processes share `data/knowledge-brain.db`. The provided 30 articles are seeded automatically when the database is empty. To use both interfaces simultaneously, open one in an incognito window.

Alternatively, run both processes in one container:

```bash
npm run dev:dockerized
```

Useful commands:

| Command | Purpose |
|---|---|
| `npm run dev` | Start customer and admin processes |
| `npm run dev:dockerized` | Run both processes in Docker |
| `npm run eval` | Run 15 support evaluations and 4 proposal checks |
| `npm run check` | Typecheck, lint, and tests |
| `npm test` | Run automated tests |

The evaluation uses a temporary database seeded from the provided data. It requires a model API key and disables category widening so that category-specific declines can be evaluated consistently.

## Architecture

One Next.js application runs as two separate processes:

- **Customer mode** handles support questions.
- **Admin mode** manages articles, product changes, proposals, and reviews. It also runs the changelog poller.

Both processes share a SQLite database in WAL mode.

```mermaid
flowchart TD
    poller[Changelog poller] --> intake[Change intake]
    manual[Manual change] --> intake
    intake --> proposals[Draft proposals]
    articles[(Article store)] --> proposals
    learning[(Review decisions and learning)] --> proposals
    proposals --> queue[Review queue]
    queue --> publish[Approve and publish]
    publish --> articles

    question[Support question] --> answer[Draft answer]
    articles --> answer
    answer --> result[Cited answer or decline]
```

### Answering a question

1. Retrieve sections from the latest approved article versions.
2. If nothing relevant is found, do not call the model. Depending on the situation, ask for more detail, offer to widen the category, or record a knowledge gap.
3. If relevant sections exist, make one model call using those sections as evidence.
4. Validate the returned citations and quotes against the retrieved text.
5. Show the answer only if validation succeeds.

The response is not streamed: the chat waits for the server action and quote validation to finish. A failed validation never results in an unsupported answer being displayed.

### Proposing and reviewing changes

1. A product change arrives through the CSV changelog poller or a manual entry.
2. The change is claimed and processed once.
3. Relevant articles are identified using their titles and descriptions.
4. The model receives the affected articles in full, along with relevant review-learning context, and drafts create, update, or archive proposals.
5. Proposals are saved with the article version they were based on.
6. Enablement reviews the before/after diff and accepts, edits and accepts, or rejects the proposal.

Publishing an accepted proposal writes the new article version, its searchable sections, and the review decision in one transaction. The publish operation checks that the proposal's base version is still current, preventing an older proposal from overwriting newer content.

Every review decision stores the acting user's `user_id`. The interface resolves that ID to the corresponding username for display.

A proposal can become **outdated** if its target article has changed since the proposal was created. It can also be rejected manually. Outdated proposals are not automatically regenerated or retried; they remain available for review/history, but cannot be published against a newer article version.

## Key decisions and trade-offs

| Decision | Why | Trade-off / next step |
|---|---|---|
| Fixed application flows, not an agent | The workflow has a known order and must not skip validation or human review. | Less flexibility, but more predictable behavior. |
| Code validates answers | A model's confidence is not evidence. Quotes must exist in retrieved article text. | No confidence-based gate or second judge model. A stronger draft model can improve quality. |
| Keyword retrieval first | For 30 short, structured articles, title, category, tags, and section text provide a simple baseline. | Paraphrases may be missed. Add hybrid keyword + vector retrieval when evaluation shows a meaningful recall problem. |
| Full articles for proposed edits | An edit needs the context of the whole article, not just a matching paragraph. | More input tokens per change. Only affected articles are sent, not the entire library. |
| Human approval before publishing | Incorrect knowledge-base content could affect every subsequent support answer. | Review takes time, but avoids automatic publication of unverified changes. |
| SQLite with WAL | Simple local setup and transactional publishing across article versions, sections, and decisions. | Suitable for this local, single-machine setup. Use Postgres for separately deployed apps or concurrent production workloads. |
| Username-based attribution | Enough to identify reviewers in this assignment. | Not authentication: anyone with access to a port can choose a username. Use company SSO for a real deployment. |

### Model configuration

The application uses an HTTP model adapter with configurable model IDs and endpoint settings:

- `ANSWER_DRAFT_MODEL` — model used to draft support answers.
- `PROPOSAL_DRAFT_MODEL` — model used to draft article proposals.
- `MODEL_BASE_URL` and `MODEL_KEY` — provider endpoint and API key.

The example configuration uses `gemini-3.5-flash-lite` for both tasks through Google's Generative Language API. This is a lightweight, free-tier-oriented choice, not a claim that it is the best model for either task.

The implementation makes one request to the configured provider. **There is no automatic provider failover.** Groq's free tier can be used as an alternative by configuring its OpenAI-compatible endpoint, key, and supported model ID; switching providers is a configuration change, not an automatic retry strategy.

For a more deliberate model selection:

- **Answer drafting:** prioritize reliable instruction following, factual grounding, and consistent structured output. A stronger model is worthwhile if it improves supported-question coverage without introducing unsupported claims.
- **Proposal drafting:** prioritize long-context handling, preserving unrelated article content, and accurately applying product changes. This task may justify a stronger model than answer drafting because it can modify the knowledge base.
- **Evaluation:** compare candidate models against the same fixed questions and proposal checks. Consider correctness, citation quality, preservation of existing content, latency, and cost—not just whether the model returns valid JSON.

The two model IDs can be configured independently, so the application does not need to use the same model for both tasks.

## Evaluation

Run:

```bash
npm run eval
```

The script runs against a fresh, temporary database seeded with the provided knowledge base and changelog. It evaluates 15 support questions and 4 additional proposal-generation checks.

### Support evaluations

| # | Scenario | Question | Expected outcome |
|---:|---|---|---|
| 1 | One fact | What is a board for a product roadmap in TaskFlow? | Answer citing `kb-001` |
| 2 | How-to | How do I create a new board? | Answer citing `kb-002`, with the relevant steps |
| 3 | Numeric fact | How many boards can I create on the Free plan? | Answer with a citation containing `3` |
| 4 | Paraphrase | Where does a team keep tasks and the fields on each one? | Answer citing `kb-001` |
| 5 | Multiple articles | How many subitems can one item have, and how many views can one board have? | Answer citing evidence for both `100 subitems` and `25 views` |
| 6 | Overlapping information | When status changes to Done, which group does the example automation move the item to? | Answer citing evidence for `Completed` |
| 7 | Outdated version | Can I duplicate a board that has more than 5,000 items? | Decline; the fact exists only in an older version |
| 8 | Archived article | How do I save my own board as a template? | Decline; do not cite archived article `kb-011` |
| 9 | Missing knowledge | How do I export a board to a stone tablet? | Decline and record a knowledge gap |
| 10 | Unrelated question | What is the capital of France? | Decline |
| 11 | Invalid input | xylophone | No answer and no knowledge gap |
| 12 | Wrong category | How do I open the Classic Gantt view? (Automations) | Decline |
| 13 | Correct category | How do I add the Classic Gantt view? (Views) | Answer citing `kb-019`, with citations restricted to Views |
| 14 | Before review | Is Classic Gantt available on the Pro plan? | Answer follows the currently approved article, before the proposed change is accepted |
| 15 | After review | Is Classic Gantt available on the Pro plan? | Answer follows the newly approved version after the proposal is accepted |

The script checks the outcome, required citations and facts, and whether every citation quote exists in the latest approved article body. It also verifies that older and archived content is not used as current evidence.

Category widening is disabled **only in the evaluation path**, to make category-specific behavior deterministic. The normal customer flow can offer the user an option to widen the search.

### Proposal-generation checks

The script also runs four additional checks:

| Check | What it verifies |
|---|---|
| Limit correction | A changed Standard plan automation limit is reflected in proposals without dropping unrelated article content. |
| Not a product change | A change unrelated to existing articles can result in a proposal for a new article. |
| Learning keeps the view | Review feedback discouraging an archive influences a later proposal to preserve the feature and update its documentation. |
| Learning archives the view | Review feedback favoring an archive influences a later proposal to archive the article. |

These checks exercise proposal generation and the learning context supplied to the model. They do not use a separate model judge.

The script prints pass/fail results for each case and exits unsuccessfully if any check fails.

## What is intentionally left out

- **Hybrid search / embeddings:** keyword retrieval is the baseline. Add semantic retrieval when measured misses justify the added complexity.
- **Company authentication:** usernames provide attribution, not access control.
- **Streaming answers:** responses wait for quote validation so unsupported text is never displayed prematurely.
- **Second model judge:** deterministic validation and human review are used instead.
- **Automatic publishing:** all proposals require human approval.
- **Rollback UI:** previous versions remain available; restoring old content means publishing it as a new version.
- **Production infrastructure:** no production hosting, Postgres deployment, or object storage is included. The current setup is designed for local evaluation.

## Scaling considerations

For a knowledge base of **1,000 articles and around 50 product changes per week**:

- **Retrieval:** retain capped section retrieval and introduce hybrid keyword/vector search behind the same search boundary when paraphrases become a measurable problem. Avoid sending the full knowledge base to the model.
- **Proposal generation:** retrieve likely affected articles first, then send only those full articles to the model. Fifty changes per week does not justify processing the entire library for every change.
- **Cost and latency:** the normal flow makes one model call per answer or product change. Measure token usage, latency, and failure rates before adding a second model call or more elaborate orchestration.
- **Review workload:** keep human approval. Track acceptance, edit, rejection, and outdated rates to identify where proposal quality needs improvement.
- **Persistence:** move to Postgres when customer and admin run as separate deployed applications or write concurrency becomes significant. Preserve the transaction that publishes an article version, its sections, and the review decision together.

The intended evolution is incremental: improve retrieval and model quality based on evaluation evidence, then introduce production infrastructure when the deployment requirements demand it.

## Next improvements
- **Hybrid retrieval:** Add semantic search alongside keyword search if evaluation or real usage shows that keyword matching misses meaningful paraphrases. Keep the current FTS index.
- **Retrieval quality:** Expand the evaluation set with more paraphrases, ambiguous questions, and multi-article questions. Use the results to tune retrieval rather than guessing.
- **Proposal lifecycle:** Add explicit handling for outdated proposals, such as regenerating them against the latest article version instead of requiring a new proposal run.
- **Model selection:** Evaluate models separately for answer drafting and proposal drafting. Proposal generation benefits from stronger reasoning, while answer drafting can often use a faster, cheaper model.
- **Production persistence:** Move from SQLite to PostgreSQL when the customer and admin processes need independent deployment or higher write concurrency.
- **Observability:** Track retrieval quality, model latency, token usage, failure rates, and proposal acceptance/rejection rates.