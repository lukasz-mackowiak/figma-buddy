import assert from "node:assert/strict";
import test from "node:test";
import { ExitError } from "./errors.js";
import { getExportName, normalizeSelectionPayload } from "./normalize.js";

const details = {
  mcpEndpoint: "http://127.0.0.1:3845/mcp",
  source: "tool:get_selection",
  exportedAt: "2026-06-15T12:00:00.000Z",
};

test("normalizes a selected component into structured JSON", () => {
  const result = normalizeSelectionPayload(
    {
      selection: [
        {
          id: "1:2",
          key: "component-key",
          name: "Primary Button",
          type: "COMPONENT",
          width: 120,
          height: 40,
          fills: [{ type: "SOLID", color: { r: 0, g: 0.2, b: 1 } }],
          componentPropertyDefinitions: {
            Size: { type: "VARIANT", defaultValue: "Medium", variantOptions: ["Small", "Medium"] },
          },
          children: [
            {
              id: "1:3",
              name: "Label",
              type: "TEXT",
              characters: "Save",
              fontSize: 14,
            },
          ],
          pluginData: "ignored",
        },
      ],
    },
    details,
  );

  assert.equal(result.metadata.exportedAt, details.exportedAt);
  assert.equal(result.component.id, "1:2");
  assert.equal(result.component.name, "Primary Button");
  assert.equal(result.component.pluginData, undefined);
  assert.deepEqual(result.component.children, [
    {
      id: "1:3",
      name: "Label",
      type: "TEXT",
      characters: "Save",
      fontSize: 14,
    },
  ]);
});

test("accepts an instance with component properties", () => {
  const result = normalizeSelectionPayload(
    {
      selectedNode: {
        id: "2:4",
        name: "Button Instance",
        type: "INSTANCE",
        componentProperties: {
          Size: { type: "VARIANT", value: "Large" },
          Disabled: { type: "BOOLEAN", value: false },
        },
      },
    },
    details,
  );

  assert.equal(getExportName(result), "Button Instance");
  assert.deepEqual(result.component.componentProperties, {
    Size: { type: "VARIANT", value: "Large" },
    Disabled: { type: "BOOLEAN", value: false },
  });
});

test("unwraps MCP text result content containing JSON", () => {
  const result = normalizeSelectionPayload(
    {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            selection: [{ id: "3:5", name: "Card", type: "COMPONENT_SET", variantProperties: { State: "Hover" } }],
          }),
        },
      ],
    },
    details,
  );

  assert.equal(result.component.type, "COMPONENT_SET");
  assert.deepEqual(result.component.variantProperties, { State: "Hover" });
});

test("unwraps MCP resource text content containing JSON", () => {
  const result = normalizeSelectionPayload(
    {
      contents: [
        {
          uri: "figma://selection",
          mimeType: "application/json",
          text: JSON.stringify({
            node: { id: "4:6", name: "Chip", type: "COMPONENT" },
          }),
        },
      ],
    },
    details,
  );

  assert.equal(result.component.name, "Chip");
});

test("rejects empty, multiple, and non-component selections", () => {
  assert.throws(() => normalizeSelectionPayload({ selection: [] }, details), {
    name: "ExitError",
    code: 2,
  } satisfies Partial<ExitError>);

  assert.throws(
    () =>
      normalizeSelectionPayload(
        {
          selection: [
            { id: "1", name: "One", type: "COMPONENT" },
            { id: "2", name: "Two", type: "COMPONENT" },
          ],
        },
        details,
      ),
    { name: "ExitError", code: 2 } satisfies Partial<ExitError>,
  );

  assert.throws(
    () => normalizeSelectionPayload({ selection: [{ id: "1", name: "Frame", type: "FRAME" }] }, details),
    { name: "ExitError", code: 3 } satisfies Partial<ExitError>,
  );
});

test("removes image and binary-like fields recursively", () => {
  const result = normalizeSelectionPayload(
    {
      selection: [
        {
          id: "1:2",
          name: "Avatar",
          type: "COMPONENT",
          fills: [
            {
              type: "IMAGE",
              imageHash: "abc",
              imageBytes: "base64",
              thumbnail: "data:image/png;base64,abc",
              color: { r: 1, g: 1, b: 1 },
            },
          ],
          children: [
            {
              id: "1:3",
              name: "Preview",
              type: "RECTANGLE",
              preview: "large image data",
            },
          ],
        },
      ],
    },
    details,
  );

  assert.deepEqual(result.component.fills, [{ type: "IMAGE", imageHash: "abc", color: { r: 1, g: 1, b: 1 } }]);
  assert.deepEqual(result.component.children, [{ id: "1:3", name: "Preview", type: "RECTANGLE" }]);
});
