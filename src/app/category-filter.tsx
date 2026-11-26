"use client";

import { ClosedFilter } from "./closed-filter";

export function CategoryFilter({ categories, defaultValue }: { categories: string[]; defaultValue: string }) {
  return <ClosedFilter name="category" label="Category" options={categories} defaultValue={defaultValue} />;
}
