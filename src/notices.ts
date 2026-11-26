export function questionFailure(question: string, maxInputChars: number): "empty" | "too_long" | "not_ready" {
  const trimmed = question.trim();
  if (trimmed.length === 0) {
    return "empty";
  }
  if (trimmed.length > maxInputChars) {
    return "too_long";
  }
  return "not_ready";
}

export function customerAlert(code: string | undefined): string | null {
  switch (code) {
    case "empty":
      return "Enter a support question.";
    case "too_long":
      return "That support question is too long.";
    case "not_ready":
      return "An answer could not be given yet. Ask again from this page.";
    case "unavailable":
      return "Customer mode only answers support questions.";
    default:
      return null;
  }
}

export function adminAlert(code: string | undefined): string | null {
  switch (code) {
    case "unavailable":
      return "Support questions are asked on the customer port.";
    case "conflict":
      return "This article changed. Edit the latest approved version.";
    case "invalid":
      return "That edit is empty or longer than the allowed input.";
    default:
      return null;
  }
}
