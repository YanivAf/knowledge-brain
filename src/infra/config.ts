import { z } from "zod";

const schema = z.object({
  mode: z.enum(["customer", "admin"]),
  databasePath: z.string().min(1),
  answerDraftModel: z.string().min(1),
  proposalDraftModel: z.string().min(1),
  modelBaseUrl: z.string().url(),
  modelKey: z.string().min(1),
  retrievalLimit: z.coerce.number().int().positive(),
  pollIntervalMs: z.coerce.number().int().positive(),
  maxInputChars: z.coerce.number().int().positive(),
  questionMaxChars: z.coerce.number().int().positive(),
  askLimitPerMinute: z.coerce.number().int().positive(),
});

export type AppConfig = z.infer<typeof schema>;

export function readConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse({
    mode: env.KNOWLEDGE_BRAIN_MODE,
    databasePath: env.DATABASE_PATH,
    answerDraftModel: env.ANSWER_DRAFT_MODEL,
    proposalDraftModel: env.PROPOSAL_DRAFT_MODEL,
    modelBaseUrl: env.MODEL_BASE_URL,
    modelKey: env.MODEL_KEY,
    retrievalLimit: env.RETRIEVAL_LIMIT,
    pollIntervalMs: env.POLL_INTERVAL_MS,
    maxInputChars: env.MAX_INPUT_CHARS,
    questionMaxChars: env.QUESTION_MAX_CHARS?.trim() || "140",
    askLimitPerMinute: env.ASK_LIMIT_PER_MINUTE?.trim() || "20",
  });
  if (!parsed.success) {
    throw new Error(`Configuration is invalid. ${parsed.error.message}`);
  }
  return parsed.data;
}
