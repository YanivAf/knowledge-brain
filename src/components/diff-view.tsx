import { Box, Text } from "@mantine/core";

export function DiffView({ lines }: { lines: Array<{ kind: string; text: string }> }) {
  return (
    <Box ff="monospace" fz="sm" style={{ lineHeight: 1.45 }}>
      {lines.map((line, index) => (
        <Box
          key={index}
          px="sm"
          bg={line.kind === "add" ? "green.1" : line.kind === "delete" ? "red.1" : undefined}
          style={{ whiteSpace: "pre-wrap" }}
        >
          <Text span ff="monospace" fz="sm" display="inline-block" w="1.1rem">
            {line.kind === "add" ? "+" : line.kind === "delete" ? "−" : " "}
          </Text>
          {line.text.length > 0 ? line.text : " "}
        </Box>
      ))}
    </Box>
  );
}
