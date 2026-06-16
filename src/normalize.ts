import { ExitError } from "./errors.js";
import type { ComponentLikeType, JsonObject, JsonValue, NormalizedExport } from "./types.js";

const COMPONENT_TYPES = new Set<ComponentLikeType>(["COMPONENT", "COMPONENT_SET", "INSTANCE"]);

const IMAGE_KEY_PATTERN =
  /^(image|images|imageBytes|bytes|binary|blob|thumbnail|preview|screenshot|svg|png|jpg|jpeg|gif|bitmap|raster|encodedImage)$/i;

const SUMMARY_KEYS = [
  "id",
  "key",
  "name",
  "type",
  "width",
  "height",
  "absoluteBoundingBox",
  "relativeTransform",
  "constraints",
  "layoutMode",
  "primaryAxisSizingMode",
  "counterAxisSizingMode",
  "primaryAxisAlignItems",
  "counterAxisAlignItems",
  "itemSpacing",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "paddingBottom",
  "layoutSizingHorizontal",
  "layoutSizingVertical",
  "fills",
  "strokes",
  "strokeWeight",
  "strokeAlign",
  "effects",
  "cornerRadius",
  "rectangleCornerRadii",
  "opacity",
  "blendMode",
  "componentPropertyDefinitions",
  "componentProperties",
  "variantProperties",
  "mainComponent",
  "description",
  "documentationLinks",
  "boundVariables",
  "explicitVariableModes",
  "resolvedVariableModes",
  "styles",
  "characters",
  "fontName",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "textAlignHorizontal",
  "textAlignVertical",
  "textCase",
  "textDecoration",
  "children",
] as const;

type SourceDetails = {
  mcpEndpoint: string;
  source: string;
  exportedAt?: string;
};

export function normalizeSelectionPayload(payload: unknown, details: SourceDetails): NormalizedExport {
  const nodes = extractSelectionNodes(payload);

  if (nodes.length === 0) {
    throw new ExitError("No selected Figma node was found.", 2);
  }

  if (nodes.length > 1) {
    throw new ExitError(`Expected exactly one selected node, found ${nodes.length}.`, 2);
  }

  const node = nodes[0];
  const type = getString(node, "type");

  if (!type || !COMPONENT_TYPES.has(type as ComponentLikeType)) {
    throw new ExitError(
      `Selected node must be a COMPONENT, COMPONENT_SET, or INSTANCE. Found ${type ?? "unknown"}.`,
      3,
    );
  }

  return {
    metadata: {
      exportedAt: details.exportedAt ?? new Date().toISOString(),
      mcpEndpoint: details.mcpEndpoint,
      source: details.source,
    },
    component: normalizeNode(node),
  };
}

export function extractSelectionNodes(payload: unknown): JsonObject[] {
  const value = unwrapPayload(payload);

  if (Array.isArray(value)) {
    return value.filter(isJsonObject);
  }

  if (!isJsonObject(value)) {
    return [];
  }

  const directSelection = firstArray(value, ["selection", "selectedNodes", "nodes"]);
  if (directSelection) {
    return directSelection.filter(isJsonObject);
  }

  for (const key of ["selectedNode", "node", "component", "instance"]) {
    const candidate = value[key];
    if (isJsonObject(candidate)) {
      return [candidate];
    }
  }

  const nestedData = value.data;
  if (nestedData !== undefined && nestedData !== value) {
    return extractSelectionNodes(nestedData);
  }

  return [];
}

export function normalizeNode(node: JsonObject): JsonObject {
  const result: JsonObject = {};

  for (const key of SUMMARY_KEYS) {
    if (Object.prototype.hasOwnProperty.call(node, key)) {
      const normalized = normalizeValue(node[key], key);
      if (normalized !== undefined) {
        result[key] = normalized;
      }
    }
  }

  return result;
}

export function normalizeValue(value: JsonValue | undefined, keyName: string): JsonValue | undefined {
  if (value === undefined || IMAGE_KEY_PATTERN.test(keyName)) {
    return undefined;
  }

  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    const normalized = value
      .map((item) => normalizeValue(item as JsonValue, keyName))
      .filter((item): item is JsonValue => item !== undefined);
    return normalized;
  }

  if (isJsonObject(value)) {
    const object: JsonObject = {};

    for (const [childKey, childValue] of Object.entries(value)) {
      const normalized = normalizeValue(childValue, childKey);
      if (normalized !== undefined) {
        object[childKey] = normalized;
      }
    }

    return object;
  }

  return undefined;
}

export function getExportName(exportData: NormalizedExport): string {
  const name = exportData.component.name;
  return typeof name === "string" ? name : "figma-component";
}

export function getExportNodeId(exportData: NormalizedExport): string {
  const id = exportData.component.id;
  return typeof id === "string" ? id : "unknown-node";
}

function unwrapPayload(payload: unknown): unknown {
  const resourceContent = extractResourceContent(payload);
  if (resourceContent !== undefined) {
    return resourceContent;
  }

  const textBlocks = extractTextBlocks(payload);
  if (textBlocks.length > 0) {
    for (const text of textBlocks) {
      const parsed = parseJsonText(text);
      if (parsed !== undefined) {
        return parsed;
      }
    }

    return textBlocks.join("\n");
  }

  return payload;
}

function extractResourceContent(payload: unknown): unknown {
  if (!isJsonObject(payload) || !Array.isArray(payload.contents)) {
    return undefined;
  }

  for (const content of payload.contents) {
    if (!isJsonObject(content)) {
      continue;
    }

    if (typeof content.text === "string") {
      const parsed = parseJsonText(content.text);
      return parsed ?? content.text;
    }
  }

  return undefined;
}

function extractTextBlocks(payload: unknown): string[] {
  if (!isJsonObject(payload)) {
    return [];
  }

  const content = payload.content;
  if (!Array.isArray(content)) {
    return [];
  }

  return content
    .filter(isJsonObject)
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text as string);
}

function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function firstArray(object: JsonObject, keys: string[]): JsonValue[] | undefined {
  for (const key of keys) {
    const value = object[key];
    if (Array.isArray(value)) {
      return value;
    }
  }

  return undefined;
}

function getString(object: JsonObject, key: string): string | undefined {
  const value = object[key];
  return typeof value === "string" ? value : undefined;
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
