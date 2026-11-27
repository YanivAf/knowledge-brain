"use client";

import { Button, Stack, Text, Title } from "@mantine/core";
import { PageTitle } from "../components/site-frame";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Stack gap="sm">
      <PageTitle title="Something went wrong" />
      <Title order={2}>Something went wrong</Title>
      <Text>This page could not be shown.</Text>
      <Button w="fit-content" onClick={() => reset()}>Try again</Button>
    </Stack>
  );
}
