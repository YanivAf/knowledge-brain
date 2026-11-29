"use client";

import { Anchor, AppShell, Badge, Burger, Container, Group, Stack, Text, Title } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AdminNav } from "./admin-nav";
import { RouteLoading } from "./route-loading";
import { SubmitButton } from "./submit-button";
import { signOut } from "./sign-in-action";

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

function PageSlot({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = `${pathname}?${search}`;
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  useEffect(() => {
    setPendingHref(null);
  }, [here]);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target;
      const anchor = target instanceof Element ? target.closest("a") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) {
        return;
      }
      const next = `${url.pathname}?${url.searchParams.toString()}`;
      if (next === `${window.location.pathname}?${window.location.search.replace(/^\?/, "")}`) {
        return;
      }
      setPendingHref(next);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return pendingHref !== null && pendingHref !== here ? <RouteLoading /> : children;
}

export function SiteFrame({ admin, username, children }: { admin: boolean; username: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const [opened, { toggle }] = useDisclosure();
  const [override, setOverride] = useState<{ path: string; title: string } | null>(null);
  const setTitle = useCallback((title: string) => {
    setOverride({ path: pathnameRef.current, title });
  }, []);
  const shown = override?.path === pathname ? override.title : fallbackTitle(pathname, admin);
  const showNav = admin && username !== null;
  const product = "TaskFlow Knowledge Brain";
  return (
    <PageTitleContext.Provider value={setTitle}>
      <AppShell
        header={{ height: 64 }}
        navbar={showNav ? { width: 220, breakpoint: "sm", collapsed: { mobile: !opened } } : undefined}
        padding="md"
      >
        <AppShell.Header bg="lime.3">
          <Group h="100%" px="md" justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap">
              {showNav ? <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Open navigation" /> : null}
              <Stack gap={0}>
                <Group gap="xs" wrap="nowrap">
                  {admin ? <Text size="xs" fw={600} c="dimmed">{product}</Text> : <Anchor component={Link} href="/" underline="never" size="xs" fw={600} c="dimmed">{product}</Anchor>}
                  {username ? <Badge variant="light">{admin ? "Admin" : "Customer"}</Badge> : null}
                </Group>
                <Title order={4}>{shown}</Title>
              </Stack>
            </Group>
            {username ? (
              <Group gap="xs" wrap="nowrap">
                <Badge variant="light" tt="none">{username}</Badge>
                <form action={signOut}>
                  <SubmitButton variant="default" size="compact-sm">Switch user</SubmitButton>
                </form>
              </Group>
            ) : null}
          </Group>
        </AppShell.Header>
        {showNav ? (
          <AppShell.Navbar p="sm" bg="white">
            <AdminNav />
          </AppShell.Navbar>
        ) : null}
        <AppShell.Main bg="gray.1">
          <Container size="xl" px={0}>
            <Suspense fallback={<RouteLoading />}>
              <PageSlot>{children}</PageSlot>
            </Suspense>
          </Container>
        </AppShell.Main>
      </AppShell>
    </PageTitleContext.Provider>
  );
}
