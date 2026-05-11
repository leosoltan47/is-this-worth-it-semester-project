import { demoSnapshot } from "./demoSnapshot.js";
import { commitResultToConvex, loadSnapshotFromConvex } from "./convexSync.js";
import { runIngestionBatch } from "./pipeline.js";

function installShutdownHandlers() {
  let shutdownSignal: NodeJS.Signals | undefined;

  const registerHandler = (signal: NodeJS.Signals) => {
    process.once(signal, () => {
      if (shutdownSignal) {
        return;
      }

      shutdownSignal = signal;
      process.stderr.write(
        `${signal} received, waiting for the current ingestion run to finish.\n`,
      );
    });
  };

  registerHandler("SIGINT");
  registerHandler("SIGTERM");

  return {
    getSignal() {
      return shutdownSignal;
    },
  };
}

function readFlag(name: string) {
  return process.argv.includes(`--${name}`);
}

function readOption(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const sourceSlug = readOption("source");
  const useDemo = readFlag("demo");
  const dryRun = readFlag("dry-run");
  const convexUrl = readOption("convex-url") ?? process.env.CONVEX_URL;
  const snapshot = convexUrl && !useDemo ? await loadSnapshotFromConvex(convexUrl) : demoSnapshot;
  const results = await runIngestionBatch(snapshot, { sourceSlug });

  if (convexUrl && !useDemo && !dryRun) {
    for (const result of results) {
      await commitResultToConvex(convexUrl, result);
    }
  }

  process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
}

const shutdown = installShutdownHandlers();

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
}).finally(() => {
  if (shutdown.getSignal() && process.exitCode === undefined) {
    process.exitCode = 0;
  }
});
