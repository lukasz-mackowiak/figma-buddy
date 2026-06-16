export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = { [key: string]: JsonValue };

export type ComponentLikeType = "COMPONENT" | "COMPONENT_SET" | "INSTANCE";

export type NormalizedExport = {
  metadata: {
    exportedAt: string;
    mcpEndpoint: string;
    source: string;
  };
  component: JsonObject;
};
