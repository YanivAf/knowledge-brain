export function namedCategory(typed: string, categories: string[]): string | undefined {
  const name = typed.trim().toLowerCase();
  if (name.length === 0) {
    return undefined;
  }
  return categories.find((category) => category.toLowerCase() === name);
}
