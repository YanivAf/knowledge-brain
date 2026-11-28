"use client";

import { useQuery } from "@tanstack/react-query";
import { Group, Stack, Text } from "@mantine/core";
import { FormLoader } from "../../../components/submit-button";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { GapStatus, gapStatusLabels, gapStatusTones } from "../../../business/terms";
import { readGapRevisions } from "../../../lib/reads";
import { gapStatusIn } from "../../../lib/revisions";
import { staleTime } from "../../../lib/stale-time.constants";
import { StatusChoice } from "../../../components/status-select";
import { setGapStatus } from "./actions";
import { gapsReturnHref } from "./list-query";

const options = Object.values(GapStatus).map((status) => ({
  value: status,
  label: gapStatusLabels[status],
  tone: gapStatusTones[status],
}));

export function GapStatusField({
  id,
  status,
  hideResolved,
  gapRevision,
  statusBy,
}: {
  id: string;
  status: GapStatus;
  hideResolved: boolean;
  gapRevision: string;
  statusBy: string | null;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLInputElement>(null);
  const query = useQuery({
    queryKey: ["gaps"],
    queryFn: () => readGapRevisions(""),
    initialData: { revision: gapRevision },
    staleTime: staleTime.gaps,
  });
  const back = gapsReturnHref(hideResolved);

  return (
    <form ref={formRef} action={setGapStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="shown" value={status} />
      <input ref={statusRef} type="hidden" name="status" value={status} />
      <input type="hidden" name="hideResolved" value={hideResolved ? "1" : "0"} />
      <Stack gap={4}>
        <Group gap="xs" align="center" wrap="nowrap">
        <StatusChoice
        label="Status"
        value={status}
        options={options}
        onChange={(value) => {
          if (!value || !statusRef.current || !formRef.current) {
            return;
          }
          void (async () => {
            let data = query.data;
            if (query.isStale) {
              const next = await query.refetch();
              if (next.data) {
                data = next.data;
              }
            }
            if (gapStatusIn(data.revision, id) !== status) {
              router.replace(`${back}${back.includes("?") ? "&" : "?"}error=conflict`);
              return;
            }
            if (!statusRef.current || !formRef.current) {
              return;
            }
            statusRef.current.value = value;
            formRef.current.requestSubmit();
          })();
        }}
        />
        <FormLoader />
        </Group>
        {statusBy ? <Text size="xs" c="dimmed">{statusBy}</Text> : null}
      </Stack>
    </form>
  );
}
