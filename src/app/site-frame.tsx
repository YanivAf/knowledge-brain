"use client";

import { Anchor, AppShell, Badge, Container, Group, Stack, Title } from "@mantine/core";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AdminNav } from "./admin-nav";

const PageTitleContext = createContext<(title: string) => void>(() => {});

export function PageTitle({ title }: { title: string }) {
  const setTitle = useContext(PageTitleContext);
  useEffect(() => {
    setTitle(title);
  }, [setTitle, title]);
  return null;
}

function fallbackTitle(pathname: string, admin: boolean): string {
  if (!admin) {
    return "Support chat";
  }
  if (pathname.startsWith("/gaps")) {
    return "Gaps";
  }
  if (pathname === "/articles/new") {
    return "New article";
  }
  if (pathname.startsWith("/changes")) {
    return "Product changes";
  }
  if (pathname.startsWith("/proposals")) {
    return "Review proposals";
  }
  if (pathname.startsWith("/learning")) {
    return "Learning";
  }
  if (pathname.startsWith("/articles")) {
    return "Edit article";
  }
  if (pathname === "/") {
    return "Articles";
  }
  return "TaskFlow Knowledge Brain";
}

export function SiteFrame({ admin, children }: { admin: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const [override, setOverride] = useState<{ path: string; title: string } | null>(null);
  const setTitle = useCallback((title: string) => {
    setOverride({ path: pathnameRef.current, title });
  }, []);
  const shown = override?.path === pathname ? override.title : fallbackTitle(pathname, admin);
  return (
    <PageTitleContext.Provider value={setTitle}>
      <AppShell header={{ height: 72 }} padding="md">
        <AppShell.Header>
          <Group h="100%" px="md" justify="space-between" wrap="nowrap">
            <Stack gap={0}>
              {admin ? (
                <Title order={4}>TaskFlow Knowledge Brain</Title>
              ) : (
                <Anchor component={Link} href="/" underline="never" c="inherit">
                  <Title order={4}>TaskFlow Knowledge Brain</Title>
                </Anchor>
              )}
              <Title order={2}>{shown}</Title>
            </Stack>
            {admin ? <AdminNav /> : <Badge variant="light">Customer</Badge>}
          </Group>
        </AppShell.Header>
        <AppShell.Main>
          <Container size="xl" px={0}>{children}</Container>
        </AppShell.Main>
      </AppShell>
    </PageTitleContext.Provider>
  );
}
