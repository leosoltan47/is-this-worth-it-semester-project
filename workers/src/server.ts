import { createServer } from "node:http";
import { Socket } from "node:net";

import { demoSnapshot } from "./demoSnapshot.js";
import { commitResultToConvex, loadSnapshotFromConvex } from "./convexSync.js";
import { runIngestionBatch } from "./pipeline.js";

const port = Number.parseInt(process.env.PORT ?? "8080", 10);

function json(statusCode: number, payload: unknown) {
  return {
    statusCode,
    body: JSON.stringify(payload, null, 2),
    headers: {
      "content-type": "application/json; charset=utf-8",
    },
  };
}

let shuttingDown = false;
const sockets = new Set<Socket>();

async function readJsonBody(request: import("node:http").IncomingMessage) {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
    sourceSlug?: string;
    dryRun?: boolean;
    demo?: boolean;
  };
}

const server = createServer(async (request, response) => {
  try {
    if (shuttingDown) {
      const result = json(503, { error: "Server shutting down." });
      response.writeHead(result.statusCode, result.headers);
      response.end(result.body);
      return;
    }

    if (request.method === "GET" && request.url === "/health") {
      const result = json(200, { ok: true });
      response.writeHead(result.statusCode, result.headers);
      response.end(result.body);
      return;
    }

    if (request.method !== "POST" || request.url !== "/ingest") {
      const result = json(404, { error: "Not found" });
      response.writeHead(result.statusCode, result.headers);
      response.end(result.body);
      return;
    }

    const body = await readJsonBody(request);
    const convexUrl = process.env.CONVEX_URL;
    const useDemo = body.demo ?? !convexUrl;
    const snapshot =
      convexUrl && !useDemo ? await loadSnapshotFromConvex(convexUrl) : demoSnapshot;
    const results = await runIngestionBatch(snapshot, { sourceSlug: body.sourceSlug });

    if (convexUrl && !useDemo && !body.dryRun) {
      for (const result of results) {
        await commitResultToConvex(convexUrl, result);
      }
    }

    const result = json(200, { results });
    response.writeHead(result.statusCode, result.headers);
    response.end(result.body);
  } catch (error) {
    const result = json(500, {
      error: error instanceof Error ? error.message : String(error),
    });
    response.writeHead(result.statusCode, result.headers);
    response.end(result.body);
  }
});

server.on("connection", (socket) => {
  sockets.add(socket);
  socket.on("close", () => {
    sockets.delete(socket);
  });
});

function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  process.stderr.write(`${signal} received, shutting down the ingestion server.\n`);

  const forceCloseTimer = setTimeout(() => {
    for (const socket of sockets) {
      socket.destroy();
    }
  }, 5_000);

  forceCloseTimer.unref();
  server.close((error) => {
    clearTimeout(forceCloseTimer);

    if (error) {
      process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
      process.exitCode = 1;
    }
  });
}

process.once("SIGINT", () => {
  shutdown("SIGINT");
});
process.once("SIGTERM", () => {
  shutdown("SIGTERM");
});

server.listen(port);
