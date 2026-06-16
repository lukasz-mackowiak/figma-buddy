import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { JsonObject } from "./types.js";

export type McpSelectionResult = {
  payload: unknown;
  source: string;
  tools: ListedTool[];
  resources: ListedResource[];
};

export type ListedTool = {
  name: string;
  description?: string;
};

export type ListedResource = {
  uri: string;
  name?: string;
  description?: string;
};

const KNOWN_SELECTION_TOOL_NAMES = [
  "get_selection",
  "getSelection",
  "get_current_selection",
  "getCurrentSelection",
  "read_selection",
  "readSelection",
  "get_selected_node",
  "getSelectedNode",
  "get_selected_nodes",
  "getSelectedNodes",
  "get_current_page_selection",
  "getCurrentPageSelection",
];

const SELECTION_WORDS = ["selection", "selected"];
const FIGMA_NODE_WORDS = ["figma", "node", "component", "instance", "current page"];

export async function readSelectedComponentFromMcp(url: string, debug: boolean): Promise<McpSelectionResult> {
  const client = new Client({ name: "figma-buddy", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(url));

  try {
    await client.connect(transport);

    const [toolsResult, resourcesResult] = await Promise.all([
      client.listTools().catch(() => ({ tools: [] })),
      client.listResources().catch(() => ({ resources: [] })),
    ]);

    const tools = toolsResult.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
    }));

    const resources = resourcesResult.resources.map((resource) => ({
      uri: resource.uri,
      name: resource.name,
      description: resource.description,
    }));

    if (debug) {
      console.error("Discovered MCP tools:", JSON.stringify(tools, null, 2));
      console.error("Discovered MCP resources:", JSON.stringify(resources, null, 2));
    }

    const tool = findSelectionTool(tools);
    if (tool) {
      const payload = await client.callTool({ name: tool.name, arguments: {} });
      return { payload, source: `tool:${tool.name}`, tools, resources };
    }

    const resource = findSelectionResource(resources);
    if (resource) {
      const payload = await client.readResource({ uri: resource.uri });
      return { payload, source: `resource:${resource.uri}`, tools, resources };
    }

    throw new MissingSelectionCapabilityError(tools, resources);
  } finally {
    await client.close();
  }
}

export class MissingSelectionCapabilityError extends Error {
  constructor(
    readonly tools: ListedTool[],
    readonly resources: ListedResource[],
  ) {
    super("MCP server does not expose a recognizable current-selection tool or resource.");
    this.name = "MissingSelectionCapabilityError";
  }
}

export function findSelectionTool(tools: ListedTool[]): ListedTool | undefined {
  const byKnownName = tools.find((tool) => KNOWN_SELECTION_TOOL_NAMES.includes(tool.name));
  if (byKnownName) {
    return byKnownName;
  }

  return tools
    .map((tool) => ({ tool, score: scoreCapability(tool.name, tool.description) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)[0]?.tool;
}

export function findSelectionResource(resources: ListedResource[]): ListedResource | undefined {
  return resources
    .map((resource) => ({
      resource,
      score: Math.max(
        scoreCapability(resource.uri, resource.description),
        scoreCapability(resource.name ?? "", resource.description),
      ),
    }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)[0]?.resource;
}

export function extractMcpPayloadData(payload: unknown): unknown {
  if (!isJsonObject(payload)) {
    return payload;
  }

  const contents = payload.contents;
  if (Array.isArray(contents)) {
    for (const content of contents) {
      if (!isJsonObject(content)) {
        continue;
      }

      if (typeof content.text === "string") {
        try {
          return JSON.parse(content.text);
        } catch {
          return content.text;
        }
      }

      if (content.blob !== undefined) {
        continue;
      }
    }
  }

  return payload;
}

function scoreCapability(name: string, description?: string): number {
  const haystack = `${name} ${description ?? ""}`.toLowerCase();
  const hasSelectionWord = SELECTION_WORDS.some((word) => haystack.includes(word));
  const figmaNodeMatches = FIGMA_NODE_WORDS.filter((word) => haystack.includes(word)).length;

  if (!hasSelectionWord) {
    return 0;
  }

  return 10 + figmaNodeMatches;
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
