export type CliOptions = {
  url: string;
  out?: string;
  debug: boolean;
};

const DEFAULT_MCP_URL = "http://127.0.0.1:3845/mcp";

export function parseArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): CliOptions {
  const options: CliOptions = {
    url: env.FIGMA_MCP_URL ?? DEFAULT_MCP_URL,
    debug: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--debug") {
      options.debug = true;
      continue;
    }

    if (arg === "--url") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error("--url requires a value");
      }
      options.url = value;
      index += 1;
      continue;
    }

    if (arg.startsWith("--url=")) {
      options.url = arg.slice("--url=".length);
      continue;
    }

    if (arg === "--out") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error("--out requires a value");
      }
      options.out = value;
      index += 1;
      continue;
    }

    if (arg.startsWith("--out=")) {
      options.out = arg.slice("--out=".length);
      continue;
    }

    if (arg === "--pretty") {
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}
