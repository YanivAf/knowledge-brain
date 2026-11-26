"use client";

import { ActionIcon, Anchor, Blockquote, Button, List, Paper, ScrollArea, Stack, Text, Textarea } from "@mantine/core";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Citation = { articleId: string; title: string; url: string; quote: string };
type AskResult =
  | { outcome: "answer"; answer: string; citations: Citation[] }
  | { outcome: "gap" }
  | { outcome: "error"; error: string; message?: string };

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  result?: AskResult;
  question?: string;
};

function assistantText(result: AskResult): string {
  if (result.outcome === "answer") {
    return result.answer;
  }
  if (result.outcome === "gap") {
    return "The knowledge base does not cover that question. The gap is flagged, and no answer was given.";
  }
  return result.message ?? (result.error === "empty" ? "Enter a support question." : "Ask one question, in fewer characters.");
}

async function requestAnswer(question: string): Promise<AskResult> {
  try {
    const response = await fetch("/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ question }),
    });
    return await response.json() as AskResult;
  } catch {
    return { outcome: "error", error: "model", message: "The model call failed. Please try again." };
  }
}

export function AskForm({ maxLength }: { maxLength: number }) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<"new" | "retry" | null>(null);
  const nextId = useRef(1);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) {
      thread.scrollTop = thread.scrollHeight;
    }
  }, [messages, pending]);

  async function send(asked: string, replaceId?: number) {
    if (asked.length === 0 || pending) {
      return;
    }
    if (replaceId === undefined) {
      const userId = nextId.current;
      nextId.current += 1;
      setMessages((current) => [...current, { id: userId, role: "user", text: asked }]);
      setQuestion("");
      setPending("new");
    } else {
      setPending("retry");
      setMessages((current) => current.map((message) => (
        message.id === replaceId ? { ...message, text: "Checking the articles", result: undefined } : message
      )));
    }
    const result = await requestAnswer(asked);
    const next = { text: assistantText(result), result, question: asked };
    if (replaceId === undefined) {
      const answerId = nextId.current;
      nextId.current += 1;
      setMessages((current) => [...current, { id: answerId, role: "assistant", ...next }]);
    } else {
      setMessages((current) => current.map((message) => (
        message.id === replaceId ? { ...message, ...next } : message
      )));
    }
    setPending(null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(question.trim());
  }

  return (
    <Stack gap="sm" maw={720}>
      <ScrollArea h="calc(100vh - 16rem)" viewportRef={threadRef} offsetScrollbars aria-live="polite">
        <Stack gap="sm">
          <Paper withBorder p="sm" radius="md" maw={560}>
            <Text>How can we help you today?</Text>
          </Paper>
          {messages.map((message) => {
            const mine = message.role === "user";
            return (
              <Paper
                key={message.id}
                p="sm"
                radius="md"
                maw={560}
                ml={mine ? "auto" : undefined}
                withBorder={!mine}
                bg={mine ? "dark.7" : undefined}
                c={mine ? "white" : undefined}
              >
                <Text style={{ whiteSpace: "pre-wrap" }}>{message.text}</Text>
                {message.result?.outcome === "answer" ? (
                  <List mt="sm">
                    {message.result.citations.map((citation) => (
                      <List.Item key={`${citation.articleId}-${citation.quote}`}>
                        <Anchor href={citation.url} c={mine ? "white" : undefined}>{citation.title}</Anchor> ({citation.articleId})
                        <Blockquote mt={4}>{citation.quote}</Blockquote>
                      </List.Item>
                    ))}
                  </List>
                ) : null}
                {message.result?.outcome === "error" && message.question ? (
                  <ActionIcon
                    mt="xs"
                    variant="default"
                    aria-label="Retry"
                    disabled={pending !== null}
                    onClick={() => void send(message.question ?? "", message.id)}
                  >
                    ↻
                  </ActionIcon>
                ) : null}
              </Paper>
            );
          })}
          {pending === "new" ? (
            <Paper withBorder p="sm" radius="md" maw={560}>
              <Text>Checking the articles</Text>
            </Paper>
          ) : null}
        </Stack>
      </ScrollArea>
      <form onSubmit={onSubmit}>
        <Stack gap="sm">
          <Textarea
            name="question"
            aria-label="TaskFlow question"
            placeholder="type your TaskFlow related question here..."
            required
            rows={3}
            maxLength={maxLength}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            rightSection={<Text size="xs" c="dimmed">{question.length} / {maxLength}</Text>}
            rightSectionWidth={72}
            rightSectionProps={{ style: { alignItems: "flex-end", paddingBottom: 8, pointerEvents: "none" } }}
          />
          <Text size="sm" c="dimmed">Tip: ask one question at a time for the best answers.</Text>
          <Button type="submit" w="fit-content" disabled={pending !== null}>
            {pending ? "Checking the articles" : "Ask"}
          </Button>
        </Stack>
      </form>
    </Stack>
  );
}
