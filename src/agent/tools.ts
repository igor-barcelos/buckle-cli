import type { ToolDefinition } from "@mariozechner/pi-coding-agent";
import * as schemas from "./tools_schema.js";

const BACKEND_URL = process.env.BACKEND_SERVER_URL || "http://localhost:8000";

const err = (e: unknown): string => (e instanceof Error ? e.message : String(e));

async function backendRequest(endpoint: string, body: Record<string, unknown>): Promise<{ content: Array<{ type: "text"; text: string }>; details: Record<string, unknown> }> {
  const url = `${BACKEND_URL}${endpoint}`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const errorText = await response.text();
      return {
        content: [{ type: "text", text: `Request failed (${response.status}): ${errorText}` }],
        details: { error: true },
      };
    }
    const result = await response.json();
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      details: result,
    };
  } catch (e) {
    return {
      content: [{ type: "text", text: `Request failed: ${err(e)}` }],
      details: { error: true },
    };
  }
}

export const openSeePyTool: ToolDefinition<typeof schemas.openseespy> = {
  name: "openseespy",
  label: "OpenSeesPy",
  description: "Finite element solver for structural analysis. Only use when analytical formulas are insufficient: statically indeterminate structures, complex frames, multi-span beams, or when detailed force distributions are needed.",
  parameters: schemas.openseespy,
  execute: async (_id, params, _signal, _onUpdate, _ctx) => backendRequest("/llm-analysis", params as Record<string, unknown>),
};

export const en1993MemberTool: ToolDefinition<typeof schemas.en1993_member> = {
  name: "en1993_member",
  label: "EN 1993 Member",
  description: "EN 1993-1-1:2005 complete steel member verification. Runs all applicable checks (compression, bending, shear, combined) and returns utilization ratios.",
  parameters: schemas.en1993_member,
  execute: async (_id, params, _signal, _onUpdate, _ctx) => backendRequest("/api/eurocode/en-1993-1-1-2005/steel/en-1993/member", params as Record<string, unknown>),
};

export const en1993CompressionTool: ToolDefinition<typeof schemas.en1993_compression> = {
  name: "en1993_compression",
  label: "EN 1993 Compression",
  description: "EN 1993-1-1:2005 axial compression check (§6.2.4). Verifies N_Ed ≤ N_c,Rd = A × f_y / γ_M0",
  parameters: schemas.en1993_compression,
  execute: async (_id, params, _signal, _onUpdate, _ctx) => backendRequest("/api/eurocode/en-1993-1-1-2005/steel/en-1993/compression", params as Record<string, unknown>),
};

export const en1993BendingTool: ToolDefinition<typeof schemas.en1993_bending> = {
  name: "en1993_bending",
  label: "EN 1993 Bending",
  description: "EN 1993-1-1:2005 bending moment check (§6.2.5). Verifies M_Ed ≤ M_c,Rd",
  parameters: schemas.en1993_bending,
  execute: async (_id, params, _signal, _onUpdate, _ctx) => backendRequest("/api/eurocode/en-1993-1-1-2005/steel/en-1993/bending", params as Record<string, unknown>),
};

export const en1993ShearTool: ToolDefinition<typeof schemas.en1993_shear> = {
  name: "en1993_shear",
  label: "EN 1993 Shear",
  description: "EN 1993-1-1:2005 shear resistance check (§6.2.6). Verifies V_Ed ≤ V_pl,Rd",
  parameters: schemas.en1993_shear,
  execute: async (_id, params, _signal, _onUpdate, _ctx) => backendRequest("/api/eurocode/en-1993-1-1-2005/steel/en-1993/shear", params as Record<string, unknown>),
};

export const en1993MaterialTool: ToolDefinition<typeof schemas.en1993_material> = {
  name: "en1993_material",
  label: "EN 1993 Material",
  description: "Get EN 1993-1-1 steel material properties (fy, fu) for a grade and thickness per Table 3.1",
  parameters: schemas.en1993_material,
  execute: async (_id, params, _signal, _onUpdate, _ctx) => backendRequest("/api/eurocode/en-1993-1-1-2005/steel/en-1993/material-properties", params as Record<string, unknown>),
};

export const customTools = [
  openSeePyTool,
  en1993MemberTool,
  en1993CompressionTool,
  en1993BendingTool,
  en1993ShearTool,
  en1993MaterialTool,
];
