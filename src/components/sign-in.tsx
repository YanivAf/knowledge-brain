"use client";

import { Alert, Button, Paper, Stack, Text, TextInput, Title } from "@mantine/core";
import { useActionState } from "react";
import { signIn } from "./sign-in-action";

export function SignIn() {
  const [state, action, pending] = useActionState(signIn, { error: "" });
  return (
    <Paper withBorder p="lg" radius="md" maw={420}>
      <form action={action}>
        <Stack gap="sm">
          <Title order={3}>Enter your username</Title>
          <Text size="sm">A username is unique. The app you enter it on is the one that username can use.</Text>
          <TextInput name="username" label="Username" required maxLength={40} autoComplete="username" />
          {state.error ? <Alert>{state.error}</Alert> : null}
          <Button type="submit" loading={pending} w="fit-content">Continue</Button>
        </Stack>
      </form>
    </Paper>
  );
}
