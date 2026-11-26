import { spawn } from "node:child_process";

const nextBin = "node_modules/.bin/next";

function start(mode, port) {
  const env = { ...process.env, KNOWLEDGE_BRAIN_MODE: mode, PORT: String(port) };
  // Next keeps a variable that is already set, so a stale shell hides .env.
  for (const name of [
    "DATABASE_PATH",
    "ANSWER_DRAFT_MODEL",
    "ANSWER_VERIFY_MODEL",
    "PROPOSAL_PLAN_MODEL",
    "PROPOSAL_DRAFT_MODEL",
    "MODEL_BASE_URL",
    "MODEL_KEY",
    "RETRIEVAL_LIMIT",
    "POLL_INTERVAL_MS",
    "MAX_INPUT_CHARS",
    "QUESTION_MAX_CHARS",
  ]) {
    delete env[name];
  }
  return spawn(nextBin, ["dev", "-H", "0.0.0.0", "-p", String(port)], {
    stdio: "inherit",
    env,
  });
}

const customer = start("customer", 3000);
const admin = start("admin", 3001);

function stop() {
  customer.kill("SIGTERM");
  admin.kill("SIGTERM");
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

for (const child of [customer, admin]) {
  child.on("exit", (code) => {
    stop();
    process.exit(code ?? 0);
  });
}
