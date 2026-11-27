import { Autocomplete, Button, createTheme, Table, Textarea, TextInput } from "@mantine/core";

export const theme = createTheme({
  primaryColor: "blue",
  defaultRadius: "md",
  cursorType: "pointer",
  components: {
    Button: Button.extend({ defaultProps: { size: "sm" } }),
    TextInput: TextInput.extend({ defaultProps: { size: "sm" } }),
    Textarea: Textarea.extend({ defaultProps: { size: "sm" } }),
    Autocomplete: Autocomplete.extend({ defaultProps: { size: "sm" } }),
    Table: Table.extend({
      defaultProps: {
        highlightOnHover: true,
        verticalSpacing: "xs",
        horizontalSpacing: "sm",
        bg: "white",
      },
    }),
  },
});
