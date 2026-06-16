#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "./cli.js";
import { ExitError } from "./errors.js";
import { extractMcpPayloadData, MissingSelectionCapabilityError, readSelectedComponentFromMcp } from "./mcp-figma.js";
import { getExportName, getExportNodeId, normalizeSelectionPayload } from "./normalize.js";
import { sanitizeFilename } from "./sanitize.js";

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const mcpResult = await readSelectedComponentFromMcp(options.url, options.debug);
  const payload = extractMcpPayloadData(mcpResult.payload);

  if (options.debug) {
    console.error("Selection payload:", JSON.stringify(payload, null, 2));
  }

  const exportData = normalizeSelectionPayload(payload, {
    mcpEndpoint: options.url,
    source: mcpResult.source,
  });

  const outputPath = options.out ?? defaultOutputPath(exportData);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(exportData, null, 2)}\n`, "utf8");

  console.log(`Exported selected Figma component to ${outputPath}`);
}

function defaultOutputPath(exportData: ReturnType<typeof normalizeSelectionPayload>): string {
  const name = sanitizeFilename(getExportName(exportData));
  const nodeId = sanitizeFilename(getExportNodeId(exportData).replace(/:/g, "-"));
  const timestamp = exportData.metadata.exportedAt.replace(/[:.]/g, "-");
  return path.join("exports", `${name}-${nodeId}-${timestamp}.json`);
}

main().catch((error: unknown) => {
  if (error instanceof ExitError) {
    console.error(error.message);
    process.exit(error.code);
  }

  if (error instanceof MissingSelectionCapabilityError) {
    console.error(error.message);
    console.error("Available tools:", JSON.stringify(error.tools, null, 2));
    console.error("Available resources:", JSON.stringify(error.resources, null, 2));
    process.exit(4);
  }

  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to export selected Figma component: ${message}`);
  process.exit(1);
});
