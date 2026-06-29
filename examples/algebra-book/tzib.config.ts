import { defineConfig } from "@tzib/core"

export default defineConfig({
  book: {
    title: "Interactive Algebra",
    subtitle: "A visual and executable introduction",
    author: "TzIB Demo Team",
    language: "en",
    license: "CC-BY-4.0"
  },
  content: {
    root: "./book",
    assets: ["./public"]
  },
  theme: {
    tokens: "./theme/tzib.theme.yml",
    allowReaderThemeToggle: true,
    allowPerBookBranding: true
  },
  labs: {
    enabled: true,
    defaultMode: "inline",
    persistLocalProgress: true,
    allowReset: true
  }
})
