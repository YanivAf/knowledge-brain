"use client";

import { TagsInput } from "@mantine/core";

export function TagField({ id, tags, suggestions, disabled = false }: { id: string; tags: string[]; suggestions: string[]; disabled?: boolean }) {
  return (
    <TagsInput
      id={id}
      name="tags"
      label="Tags"
      description="Each tag is separate. Press Enter to add one."
      defaultValue={tags}
      data={suggestions}
      splitChars={[","]}
      clearable={!disabled}
      disabled={disabled}
    />
  );
}
