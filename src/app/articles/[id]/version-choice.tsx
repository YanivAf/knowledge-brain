"use client";

import { Button, Group, Select } from "@mantine/core";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function VersionChoice({
  articleId,
  options,
  selectedId,
  latestId,
}: {
  articleId: string;
  options: Array<{ value: string; label: string }>;
  selectedId: string;
  latestId: string;
}) {
  const router = useRouter();
  return (
    <Group align="flex-end">
      <Select
        id="article-version"
        label="Version"
        data={options}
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
  );
}
