import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const cli = path.resolve("packages/cli/dist/index.js");

test("tzib CLI initializes and builds the algebra template", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tzib-cli-"));
  execFileSync(process.execPath, [cli, "init", "book", "--template", "algebra"], {
    cwd: tmp,
    encoding: "utf8"
  });

  const generated = path.resolve(tmp, "book");
  assert.equal(fs.existsSync(path.join(generated, "book", "01-introduction", "index.tzmd")), true);
  execFileSync(process.execPath, [cli, "build"], {
    cwd: generated,
    encoding: "utf8"
  });
  assert.equal(fs.existsSync(path.join(generated, "dist", "index.html")), true);
  fs.rmSync(tmp, { recursive: true, force: true });
});
