"use client";

import { Anchor, Badge, Group } from "@mantine/core";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Library" },
  { href: "/changes", label: "Product changes" },
  { href: "/proposals", label: "Review proposals" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <Group gap="md">
      {links.map((link) => {
        const current = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Anchor
            key={link.href}
            component={Link}
            href={link.href}
            aria-current={current ? "page" : undefined}
            fw={current ? 700 : 500}
            underline={current ? "always" : "hover"}
          >
            {link.label}
          </Anchor>
        );
      })}
      <Badge variant="light">Admin</Badge>
    </Group>
  );
}
