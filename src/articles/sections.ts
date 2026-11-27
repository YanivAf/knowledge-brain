export type SectionDraft = {
  heading: string;
  text: string;
};

export function sectionsFromBody(title: string, body: string): SectionDraft[] {
  const sections: SectionDraft[] = [];
  let heading = title;
  let lines: string[] = [];
  let started = false;

  const flush = () => {
    const text = lines.join("\n").trim();
    if (text.length > 0) {
      sections.push({ heading, text });
    }
    lines = [];
  };

  for (const line of body.split("\n")) {
    const match = /^(#{1,6})\s+(.*)$/.exec(line);
    if (match) {
      flush();
      heading = match[2].trim();
      started = true;
      continue;
    }
    lines.push(line);
  }
  flush();

  if (!started && sections.length === 0 && body.trim().length > 0) {
    sections.push({ heading: title, text: body.trim() });
  }
  return sections;
}
