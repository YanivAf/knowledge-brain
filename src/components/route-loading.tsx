import { Center, Loader, Stack, Text } from "@mantine/core";

export function RouteLoading() {
  return (
    <Center mih={240}>
      <Stack align="center" gap="sm">
        <Loader />
        <Text size="sm" c="dimmed">Loading</Text>
      </Stack>
    </Center>
  );
}
