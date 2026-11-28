export function modelFailureMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : "";
  if (name === "TimeoutError" || message.includes("aborted due to timeout")) {
    return "The model took too long. Please try again.";
  }
  return "The model call failed. Please try again.";
}

export function questionFailure(question: string, maxInputChars: number): "empty" | "too_long" | null {
  const trimmed = question.trim();
  if (trimmed.length === 0) {
    return "empty";
  }
  if (trimmed.length > maxInputChars) {
    return "too_long";
  }
  return null;
}

export function customerAlert(code: string | undefined): string | null {
  switch (code) {
    case "empty":
      return "Enter a support question.";
    case "too_long":
      return "Ask one question, in fewer characters.";
    case "not_ready":
      return "An answer could not be given yet. Ask again from this page.";
    case "unavailable":
      return "Customer mode only answers support questions.";
    case "rate_limited":
      return "Too many questions in a short time. Wait a minute and ask again.";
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
      return "Enter a title, a category, and the article text.";
    default:
      return null;
  }
}
