# Runtime Protocol

TzIB runtime adapters normalize all execution results to `TzibRuntimeOutput`.

Supported output kinds include:

- text
- stderr
- html
- markdown
- json
- table
- figure
- plot
- file
- checkpoint

Execution modes are `isolated`, `chapter-session`, `lab-session`, `replayable`, and `server`. v1 defaults should avoid hidden mutable notebook state.
