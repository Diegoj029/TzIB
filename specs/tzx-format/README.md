# TZX Package Format

`.tzx` is the packaged TzIB book format.

The v1 package may be a structured directory package and must contain:

```txt
manifest.json
content/
assets/
graphs/
controls/
animations/
labs/
theme/
data/
references/
exports/
```

The manifest format starts with:

```json
{
  "format": "tzx",
  "version": "1.0.0",
  "book": {
    "title": "Interactive Algebra",
    "language": "en"
  },
  "entry": "content/index.tzmd"
}
```
