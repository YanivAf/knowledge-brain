"use client";

import { Button, Stack, Text } from "@mantine/core";
import { PageTitle } from "../components/site-frame";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Stack gap="sm">
      <PageTitle title="Something went wrong" />
      <Text>This page could not be shown.</Text>
      <Button w="fit-content" onClick={() => reset()}>Try again</Button>
    </Stack>
  );
}
