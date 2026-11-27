export function hidesResolved(value: string | undefined): boolean {
  return value !== "0";
}

export function gapsReturnHref(hideResolved: boolean): string {
  return hideResolved ? "/gaps" : "/gaps?hideResolved=0";
}

export function gapsNavHref(pathname: string, search: string): string {
  if (pathname !== "/gaps") {
    return "/gaps";
  }
  return search.length > 0 ? `/gaps?${search}` : "/gaps";
}
