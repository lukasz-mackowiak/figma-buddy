# figma-buddy

CLI for exporting structured JSON data from the currently selected Figma component through a locally running MCP server.

## Usage

Start Figma's local MCP server, select exactly one component-like node, then run:

```bash
npm run export:selected
```

Options:

```bash
npm run export:selected -- --url http://127.0.0.1:3845/mcp
npm run export:selected -- --out exports/component.json
npm run export:selected -- --debug
```

The default MCP endpoint is `FIGMA_MCP_URL` or `http://127.0.0.1:3845/mcp`.

The export excludes image bytes, screenshots, thumbnails, raster previews, and binary blobs.
