import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextRequest, NextResponse } from "next/server";
import { getDefaultOrderingService } from "@twiggy-genie/api/app";
import { verifyEvalToken } from "@twiggy-genie/api/auth";
import { createMcpServer } from "@twiggy-genie/api/mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleMcp(request: NextRequest): Promise<Response> {
  const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "");
  if (!match) {
    return NextResponse.json({ error: "Bearer token required" }, { status: 401 });
  }
  const payload = verifyEvalToken(match[1]);
  if (!payload) {
    return NextResponse.json({ error: "Invalid or expired bearer token" }, { status: 401 });
  }

  const server = createMcpServer(getDefaultOrderingService(), payload.sub);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("Unhandled MCP route error", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    await server.close();
  }
}

export { handleMcp as DELETE, handleMcp as GET, handleMcp as POST };
