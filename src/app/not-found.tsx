import { Stack, Text, Title } from "@mantine/core";
import { PageTitle } from "../components/site-frame";

export default function NotFound() {
  return (
    <Stack gap="sm">
      <PageTitle title="That page is not available" />
      <Title order={2}>That page is not available</Title>
      <Text>The link does not match an article or a screen in this mode.</Text>
    </Stack>
  );
}
