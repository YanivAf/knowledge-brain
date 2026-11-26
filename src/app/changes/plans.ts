export const planOptions = ["Free", "Basic", "Standard", "Pro", "Enterprise"];

export function plansText(plans: string): string {
  return plans.split(";").map((plan) => plan.trim()).filter((plan) => plan.length > 0).join(", ");
}
