export function tagsFromForm(formData: FormData): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const value of formData.getAll("tags")) {
    for (const part of String(value).split(",")) {
      const tag = part.trim();
      const key = tag.toLowerCase();
      if (tag.length === 0 || seen.has(key)) {
        continue;
      }
      seen.add(key);
      tags.push(tag);
    }
  }
  return tags;
}
