"use client";

import { Anchor, Blockquote, Button, Group, List, Loader, Paper, ScrollArea, Stack, Text, Textarea } from "@mantine/core";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { categoryWidenReply, missingDetailReply } from "../../business/answers/gap";
import { namedCategory } from "../../business/answers/named-category";
import { askQuestion, type AskResponse } from "./questions/actions";

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  result?: AskResponse;
  question?: string;
  showCategoryChoices?: boolean;
};

function assistantText(result: AskResponse): string {
  if (result.outcome === "answer") {
    return result.answer;
  }
  if (result.outcome === "gap") {
    if (result.detail) {
      return missingDetailReply;
    }
    return "As an AI assistant, I can't help you directly. Rest assured, I've brought this gap to the attention of our enablement team, so they can address it. In the meantime, let me know if there's anything else I can help you with.";
  }
  if (result.error === "rate_limited") {
    return result.message ?? "Too many questions in a short time. Wait a minute and ask again.";
  }
  return result.message ?? (result.error === "empty" ? "Enter a support question." : "Ask one question, in fewer characters.");
}

async function requestAnswer(question: string, category: string): Promise<AskResponse> {
  try {
    return await askQuestion(question, category);
  } catch {
    return { outcome: "error", error: "model", message: "The model call failed. Please try again." };
  }
}

export function AskForm({ maxLength, categories }: { maxLength: number; categories: string[] }) {
  const [question, setQuestion] = useState("");
  const categoryRef = useRef("");
  const [categoryRetry, setCategoryRetry] = useState<{ question: string } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<"new" | "retry" | null>(null);
  const nextId = useRef(1);
  const threadRef = useRef<HTMLDivElement>(null);

  function applyCategory(next: string) {
    categoryRef.current = next;
  }

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) {
      thread.scrollTop = thread.scrollHeight;
    }
  }, [messages, pending]);

  async function send(asked: string, replaceId?: number, userText?: string, searchCategory?: string) {
    if (asked.length === 0 || pending) {
      return;
    }
    const display = userText ?? asked;
    if (replaceId === undefined) {
      const userId = nextId.current;
      nextId.current += 1;
      setMessages((current) => [...current, { id: userId, role: "user", text: display }]);
      setQuestion("");
      setPending("new");
    } else {
      setPending("retry");
      setMessages((current) => current.map((message) => (
        message.id === replaceId ? { ...message, text: "Checking the articles", result: undefined, showCategoryChoices: false } : message
      )));
    }
    const scoped = searchCategory ?? categoryRef.current;
    const result = await requestAnswer(asked, scoped);
    if (replaceId === undefined && result.outcome === "gap" && result.widenCategory !== undefined) {
      const missedCategory = result.widenCategory;
      setCategoryRetry({ question: asked });
      const answerId = nextId.current;
      nextId.current += 1;
      setMessages((current) => [
        ...current.map((message) => (message.showCategoryChoices ? { ...message, showCategoryChoices: false } : message)),
        {
          id: answerId,
          role: "assistant",
          text: categoryWidenReply(missedCategory),
          showCategoryChoices: true,
        },
      ]);
      setPending(null);
      return;
    }
    setCategoryRetry(null);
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

  function retryInCategory(selected: string) {
    if (!categoryRetry || pending) {
      return;
    }
    const asked = categoryRetry.question;
    applyCategory(selected);
    setCategoryRetry(null);
    void send(asked, undefined, selected, selected);
  }

  function chooseCategory(selected: string) {
    if (pending || messages.length > 0) {
      return;
    }
    const userId = nextId.current;
    nextId.current += 1;
    const answerId = nextId.current;
    nextId.current += 1;
    applyCategory(selected);
    setMessages([
      { id: userId, role: "user", text: selected },
      { id: answerId, role: "assistant", text: `Got it, what is your specific question regarding ${selected}?` },
    ]);
  }

  function ask(typed: string) {
    if (categoryRetry) {
      const named = namedCategory(typed, categories);
      if (named) {
        retryInCategory(named);
        setQuestion("");
        return;
      }
      applyCategory("");
      setCategoryRetry(null);
      void send(typed, undefined, undefined, "");
      return;
    }
    if (messages.length === 0) {
      const named = namedCategory(typed, categories);
      if (named) {
        chooseCategory(named);
        setQuestion("");
        return;
      }
    }
    void send(typed);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    ask(question.trim());
  }

  function onQuestionKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      ask(event.currentTarget.value.trim());
    }
  }

  return (
    <Paper withBorder radius="md" bg="white" p="md" maw={720}>
      <Stack gap="sm">
        <ScrollArea h="calc(100vh - 18rem)" viewportRef={threadRef} offsetScrollbars aria-live="polite">
        <Stack gap="sm">
          <Paper withBorder p="sm" radius="md" maw={560}>
            <Text>Hi! I am the TaskFlow assistant. What do you need help with today?</Text>
            {messages.length === 0 ? (
              <Group mt="sm" gap="xs">
                {categories.map((item) => (
                  <Button key={item} variant="light" size="xs" disabled={pending !== null} onClick={() => chooseCategory(item)}>
                    {item}
                  </Button>
                ))}
              </Group>
            ) : null}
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
                {message.showCategoryChoices ? (
                  <Group mt="sm" gap="xs">
                    {categories.map((item) => (
                      <Button
                        key={item}
                        variant="light"
                        size="xs"
                        disabled={pending !== null || !categoryRetry}
                        onClick={() => retryInCategory(item)}
                      >
                        {item}
                      </Button>
                    ))}
                  </Group>
                ) : null}
                {message.result?.outcome === "error" && message.question ? (
                  <Button
                    mt="xs"
                    size="xs"
                    variant="light"
                    loading={pending === "retry"}
                    disabled={pending !== null}
                    onClick={() => void send(message.question ?? "", message.id)}
                  >
                    Try again
                  </Button>
                ) : null}
                {pending === "retry" && message.text === "Checking the articles" ? (
                  <Loader mt="xs" size="sm" />
                ) : null}
              </Paper>
            );
          })}
          {pending === "new" ? (
            <Paper withBorder p="sm" radius="md" maw={560}>
              <Group gap="xs" wrap="nowrap">
                <Loader size="sm" />
                <Text>Checking the articles</Text>
              </Group>
            </Paper>
          ) : null}
        </Stack>
      </ScrollArea>
      <form onSubmit={onSubmit}>
        <Stack gap="sm">
          <Group align="flex-end" gap="sm" wrap="nowrap">
            <Textarea
              flex={1}
              name="question"
              aria-label="TaskFlow question"
              placeholder="type your TaskFlow related question here..."
              required
              rows={3}
              maxLength={maxLength}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={onQuestionKeyDown}
              rightSection={<Text size="xs" c="dimmed">{question.length} / {maxLength}</Text>}
              rightSectionWidth={72}
              rightSectionProps={{ style: { alignItems: "flex-end", paddingBottom: 8, pointerEvents: "none" } }}
            />
            <Button type="submit" loading={pending !== null}>Ask</Button>
          </Group>
          <Text size="sm" c="dimmed">Tip: ask one question at a time for the best answers.</Text>
        </Stack>
      </form>
      </Stack>
    </Paper>
  );
}
