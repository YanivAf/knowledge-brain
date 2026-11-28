export type Mode = "customer" | "admin";

export function pathAllowed(mode: Mode, pathname: string): boolean {
  if (mode === "customer") {
    return pathname === "/";
  }
  return true;
}
