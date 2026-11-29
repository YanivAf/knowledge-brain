const blankMessage = "Fill in this field";

export function blockBlankRequired(form: HTMLFormElement): boolean {
  let blocked = false;
  for (const element of form.querySelectorAll("input, textarea, select")) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) {
      continue;
    }
    if (element.disabled || element.type === "hidden" || !element.required) {
      if (element.validationMessage === blankMessage) {
        element.setCustomValidity("");
      }
      continue;
    }
    const spacesOnly = element.value.length > 0 && element.value.trim().length === 0;
    if (spacesOnly) {
      element.setCustomValidity(blankMessage);
      blocked = true;
    } else if (element.validationMessage === blankMessage) {
      element.setCustomValidity("");
    }
  }
  return blocked;
}

export function holdInvalidSubmit(event: { preventDefault(): void; currentTarget: HTMLFormElement }): boolean {
  const form = event.currentTarget;
  const blank = blockBlankRequired(form);
  if (blank || !form.checkValidity()) {
    event.preventDefault();
    form.reportValidity();
    return true;
  }
  return false;
}
