"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export function KeepFresh<Argument>({
  queryKey,
  staleTime,
  read,
  readArg,
  initialData,
}: {
  queryKey: readonly unknown[];
  staleTime: number;
  read: (arg: Argument) => Promise<{ revision: string }>;
  readArg: Argument;
  initialData: { revision: string };
}) {
  const router = useRouter();
  const seen = useRef(initialData.revision);
  const query = useQuery({
    queryKey,
    queryFn: () => read(readArg),
    initialData,
    staleTime,
    refetchInterval: staleTime,
  });

  useEffect(() => {
    const next = query.data?.revision;
    if (next && next !== seen.current) {
      seen.current = next;
      router.refresh();
    }
  }, [query.data, router]);

  return null;
}
