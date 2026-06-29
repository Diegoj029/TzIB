import { defineConfig } from "@tzib/core"

export default defineConfig({
  book: {
    title: "Minimal TzIB Book",
    language: "en",
    license: "CC-BY-4.0"
  },
  content: {
    root: "./book",
    assets: ["./public"]
  },
  theme: {
    tokens: "./theme/tzib.theme.yml"
  }
})
