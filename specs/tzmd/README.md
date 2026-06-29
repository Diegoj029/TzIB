# TzMD

TzMD is TzIB Markdown. It supports frontmatter, headings, paragraphs, emphasis, links, images, code fences, inline math, block math, equation labels, references, citations, glossary terms, and component-like directives.

## Required v1 Blocks

- `# Heading`
- fenced code blocks
- inline math with `$...$`
- block math with `$$...$$`
- equation labels with `$$ {#eq-linear}`
- graph embeds with `<MathGraph src="./graphs/example.tzgraph.yml" />`
- lab embeds with `<Lab src="./labs/example.tzlab.yml" />`
- callouts with `<Callout type="idea" title="Main idea">`
- checkpoints with `<Checkpoint id="example">`

The parser emits the framework-independent TzIB AST.
