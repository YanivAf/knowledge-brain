export type Mode = "customer" | "admin";

const customerPaths = new Set(["/", "/questions"]);

export function pathAllowed(mode: Mode, pathname: string): boolean {
  if (mode === "customer") {
    return customerPaths.has(pathname);
  }
  return pathname !== "/questions";
}
