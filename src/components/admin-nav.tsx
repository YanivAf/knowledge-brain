"use client";

import { NavLink, Stack } from "@mantine/core";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Articles" },
  { href: "/gaps", label: "Gaps" },
  { href: "/changes", label: "Product changes" },
  { href: "/proposals", label: "Review proposals" },
  { href: "/learning", label: "Learning" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <Stack gap={4}>
      {links.map((link) => {
        const current = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <NavLink
            key={link.href}
            component={Link}
            href={link.href}
            label={link.label}
            active={current}
            aria-current={current ? "page" : undefined}
          />
        );
      })}
    </Stack>
  );
}
