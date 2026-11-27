"use client";

import { Button, Group, Select, Stack, Text } from "@mantine/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatWhen } from "../../../../components/format-when";

export function VersionChoice({
  articleId,
  options,
  selectedId,
  latestId,
}: {
  articleId: string;
  options: Array<{ value: string; createdAt: string; number: number; latest: boolean; username: string | null }>;
  selectedId: string;
  latestId: string;
}) {
  const router = useRouter();
  const selected = options.find((option) => option.value === selectedId);
  return (
    <Stack gap={4} align="flex-end">
      <Group align="flex-end">
        <Select
          id="article-version"
          label="Version"
          data={options.map((option) => ({
            value: option.value,
            label: [
              `Version ${option.number}`,
              option.latest ? "Latest" : "",
              formatWhen(option.createdAt),
            ].filter(Boolean).join(" · "),
          }))}
          value={selectedId}
          allowDeselect={false}
          w={360}
          onChange={(value) => {
            if (!value || value === latestId) {
              router.push(`/articles/${articleId}`);
              return;
            }
            router.push(`/articles/${articleId}?version=${value}`);
          }}
        />
        {selectedId === latestId ? null : (
          <Button component={Link} href={`/articles/${articleId}`} variant="default">Latest version</Button>
        )}
      </Group>
      {selected?.username ? <Text size="sm">Saved by {selected.username}</Text> : null}
    </Stack>
  );
}
