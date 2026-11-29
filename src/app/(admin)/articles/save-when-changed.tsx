"use client";

import { useEffect, useRef, useState } from "react";
import { tagsFromForm } from "../../../business/articles/tags";
import { SubmitButton } from "../../../components/submit-button";

export function SaveWhenChanged({
  title,
  body,
  category,
  tags,
}: {
  title: string;
  body: string;
  category: string;
  tags: string[];
}) {
  const marker = useRef<HTMLSpanElement>(null);
  const [dirty, setDirty] = useState(false);
  const savedTags = [...tags].sort().join("\n");

  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) {
      return;
    }
    const snapshot = () => {
      const data = new FormData(form);
      const nextTags = tagsFromForm(data).sort().join("\n");
      setDirty(
        String(data.get("title") ?? "") !== title
        || String(data.get("body") ?? "") !== body
        || String(data.get("category") ?? "") !== category
        || nextTags !== savedTags,
      );
    };
    form.addEventListener("input", snapshot);
    form.addEventListener("change", snapshot);
    return () => {
      form.removeEventListener("input", snapshot);
      form.removeEventListener("change", snapshot);
    };
  }, [title, body, category, savedTags]);

  return (
    <>
      <span ref={marker} hidden />
      <SubmitButton disabled={!dirty}>Save article</SubmitButton>
    </>
  );
}
