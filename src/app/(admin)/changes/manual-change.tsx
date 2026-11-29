"use client";

import { Button, Modal, Stack, Textarea, TextInput } from "@mantine/core";
import { type FormEvent } from "react";
import { SubmitButton } from "../../../components/submit-button";
import { holdInvalidSubmit } from "../../../components/form-validity";
import { useDisclosure } from "@mantine/hooks";
import { Notice } from "../../../components/notice";
import { saveChange } from "./actions";
import { ChangeTypeField } from "./change-type-field";
import { PlansField } from "./plans-field";

export function ManualChange({
  maxLength,
  plans,
  error,
}: {
  maxLength: number;
  plans: string[];
  error: string | null;
}) {
  const [opened, { open, close }] = useDisclosure(error !== null);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const boxes = [...form.querySelectorAll<HTMLInputElement>('input[name="plans"]')];
    const picked = boxes.some((box) => box.checked);
    if (boxes[0]) {
      boxes[0].setCustomValidity(picked ? "" : "Select at least one plan");
    }
    holdInvalidSubmit(event);
  }
  return (
    <>
      <Button type="button" onClick={open} w="fit-content">Manual product change</Button>
      <Modal opened={opened} onClose={close} title="Manual product change" size="lg">
        <form action={saveChange} onSubmit={onSubmit}>
          <Stack gap="sm">
            {error ? <Notice tone="danger">{error}</Notice> : null}
            <TextInput id="title" name="title" label="Title" required maxLength={200} />
            <TextInput id="publishedAt" name="publishedAt" type="date" label="Published at" required />
            <ChangeTypeField />
            <PlansField plans={plans} />
            <Textarea id="description" name="description" label="What changed" required rows={6} maxLength={maxLength} />
            <SubmitButton w="fit-content">Save product change</SubmitButton>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
