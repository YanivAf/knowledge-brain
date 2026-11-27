import { Paper, Stack, Text, Title } from "@mantine/core";
import { SubmitButton } from "./submit-button";
import { Notice } from "./notice";
import { signOut } from "./sign-in-action";

export function WrongSide({ username, side }: { username: string; side: "admin" | "customer" }) {
  const here = side === "admin" ? "customer" : "admin";
  return (
    <Paper withBorder p="lg" radius="md" maw={480} mx="auto">
      <Stack gap="sm">
        <Title order={3}>{username} cannot use this app</Title>
        <Notice tone="warning">
          {`${username} was entered on the ${side} app. This is the ${here} app. Use a different username here.`}
        </Notice>
        <Text size="sm">Leaving clears this username on this browser so another username can be entered.</Text>
        <form action={signOut}>
          <SubmitButton variant="default">Switch user</SubmitButton>
        </form>
      </Stack>
    </Paper>
  );
}
