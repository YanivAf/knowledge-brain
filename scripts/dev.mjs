import { spawn } from "node:child_process";

const nextBin = "node_modules/.bin/next";

function start(mode, port) {
  return spawn(nextBin, ["dev", "-H", "0.0.0.0", "-p", String(port)], {
    stdio: "inherit",
    env: { ...process.env, KNOWLEDGE_BRAIN_MODE: mode, PORT: String(port) },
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
