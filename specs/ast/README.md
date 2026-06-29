# AST

The TzIB AST is owned by `@tzib/ast` and must not depend on React, MDX, Docusaurus, Quarto, Jupyter, or notebook state.

The v1 AST includes:

- document metadata and diagnostics
- headings, paragraphs, code blocks, math blocks
- callouts, figures, graph embeds, lab embeds, checkpoints
- text, emphasis, strong, code, links, images, inline math, references, citations, and glossary terms

Compiler packages may enrich cloned AST nodes, such as adding equation numbers or resolved reference labels.
