"use client";

import { Checkbox, Group } from "@mantine/core";

export function PlansField({ plans }: { plans: string[] }) {
  return (
    <Checkbox.Group label="Plans affected" required>
      <Group>
        {plans.map((plan) => (
          <Checkbox key={plan} name="plans" value={plan} label={plan} />
        ))}
      </Group>
    </Checkbox.Group>
  );
}
