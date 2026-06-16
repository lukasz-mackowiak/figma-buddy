import assert from "node:assert/strict";
import test from "node:test";
import { parseArgs } from "./cli.js";
import { sanitizeFilename } from "./sanitize.js";

test("parses CLI defaults and overrides", () => {
  assert.deepEqual(parseArgs([], {}), {
    url: "http://127.0.0.1:3845/mcp",
    debug: false,
  });

  assert.deepEqual(parseArgs(["--url", "http://localhost:9999/mcp", "--out=exports/x.json", "--debug"], {}), {
    url: "http://localhost:9999/mcp",
    out: "exports/x.json",
    debug: true,
  });

  assert.deepEqual(parseArgs([], { FIGMA_MCP_URL: "http://localhost:1234/mcp" }), {
    url: "http://localhost:1234/mcp",
    debug: false,
  });
});

test("sanitizes component names for filenames", () => {
  assert.equal(sanitizeFilename("Primary Button / Large:Hover"), "primary-button-large-hover");
  assert.equal(sanitizeFilename(""), "figma-component");
});
