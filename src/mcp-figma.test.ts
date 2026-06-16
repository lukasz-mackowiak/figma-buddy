import assert from "node:assert/strict";
import test from "node:test";
import { extractMcpPayloadData, findSelectionResource, findSelectionTool } from "./mcp-figma.js";

test("prefers known selection tool names", () => {
  const tool = findSelectionTool([
    { name: "describe_node", description: "Reads a node" },
    { name: "getSelection", description: "Returns the current Figma selection" },
  ]);

  assert.equal(tool?.name, "getSelection");
});

test("discovers selection tools by description", () => {
  const tool = findSelectionTool([
    { name: "metadata", description: "File metadata" },
    { name: "figma_current_node", description: "Read currently selected component from Figma" },
  ]);

  assert.equal(tool?.name, "figma_current_node");
});

test("discovers selection resources", () => {
  const resource = findSelectionResource([
    { uri: "figma://file", name: "File" },
    { uri: "figma://current-selection", name: "Current selection" },
  ]);

  assert.equal(resource?.uri, "figma://current-selection");
});

test("extracts JSON text from MCP resource payloads", () => {
  const payload = extractMcpPayloadData({
    contents: [
      {
        uri: "figma://selection",
        mimeType: "application/json",
        text: "{\"selection\":[]}",
      },
    ],
  });

  assert.deepEqual(payload, { selection: [] });
});
