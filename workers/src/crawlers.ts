import { CrawlDocument, SourceRegistryEntry } from "./types.js";

export const DEFAULT_CRAWL_TIMEOUT_MS = 15_000;
export const DEFAULT_MAX_CRAWL_BODY_BYTES = 2 * 1024 * 1024;

export class ManualFeedRequiredError extends Error {
  constructor(sourceSlug: string) {
    super(`Source ${sourceSlug} requires a manual feed.`);
  }
}

export class CrawlTimeoutError extends Error {
  constructor(sourceSlug: string, timeoutMs: number) {
    super(`Source ${sourceSlug} timed out after ${timeoutMs}ms.`);
  }
}

export class CrawlResponseTooLargeError extends Error {
  constructor(sourceSlug: string, maxBodyBytes: number, actualBodyBytes: number) {
    super(
      `Source ${sourceSlug} exceeded the max body size of ${maxBodyBytes} bytes (received ${actualBodyBytes} bytes).`,
    );
  }
}

function abortController(controller: AbortController, reason: unknown) {
  if (!controller.signal.aborted) {
    controller.abort(reason);
  }
}

function createTimeoutGuard(
  controller: AbortController,
  sourceSlug: string,
  timeoutMs: number,
) {
  const timeoutError = new CrawlTimeoutError(sourceSlug, timeoutMs);
  let rejectTimeout: ((error: CrawlTimeoutError) => void) | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    rejectTimeout = reject;
  });
  const timeoutHandle = setTimeout(() => {
    abortController(controller, timeoutError);
    rejectTimeout?.(timeoutError);
  }, timeoutMs);

  return {
    timeoutPromise,
    clear() {
      clearTimeout(timeoutHandle);
    },
  };
}

async function readResponseBody(
  response: Response,
  sourceSlug: string,
  maxBodyBytes: number,
  controller: AbortController,
) {
  const contentLengthHeader = response.headers.get("content-length");
  const contentLength = contentLengthHeader
    ? Number.parseInt(contentLengthHeader, 10)
    : Number.NaN;

  if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
    const error = new CrawlResponseTooLargeError(sourceSlug, maxBodyBytes, contentLength);
    abortController(controller, error);
    throw error;
  }

  if (!response.body) {
    return "";
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let body = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      totalBytes += value.byteLength;

      if (totalBytes > maxBodyBytes) {
        const error = new CrawlResponseTooLargeError(sourceSlug, maxBodyBytes, totalBytes);
        abortController(controller, error);
        await reader.cancel(error).catch(() => undefined);
        throw error;
      }

      body += decoder.decode(value, { stream: true });
    }

    body += decoder.decode();
    return body;
  } finally {
    reader.releaseLock();
  }
}

export async function crawlSource(
  source: SourceRegistryEntry,
  fetchImpl: typeof fetch,
  now = Date.now(),
  timeoutMs = DEFAULT_CRAWL_TIMEOUT_MS,
  maxBodyBytes = DEFAULT_MAX_CRAWL_BODY_BYTES,
): Promise<CrawlDocument> {
  if (source.robotsPolicy === "manual-only" || source.parserType === "manualFeed") {
    throw new ManualFeedRequiredError(source.slug);
  }

  const controller = new AbortController();
  const timeout = createTimeoutGuard(controller, source.slug, timeoutMs);

  try {
    const response = await Promise.race([
      fetchImpl(source.baseUrl, {
        headers: {
          "user-agent": "worth-it-ncy-worker/1.0 (+manual fallback support)",
          accept: "text/html,application/json;q=0.9,*/*;q=0.8",
        },
        signal: controller.signal,
      }),
      timeout.timeoutPromise,
    ]);

    if (!response.ok) {
      throw new Error(`Source ${source.slug} returned HTTP ${response.status}.`);
    }

    return {
      body: await Promise.race([
        readResponseBody(response, source.slug, maxBodyBytes, controller),
        timeout.timeoutPromise,
      ]),
      contentType: response.headers.get("content-type") ?? "text/html",
      fetchedAt: now,
      finalUrl: response.url || source.baseUrl,
    };
  } catch (error) {
    if (error instanceof CrawlTimeoutError) {
      throw error;
    }

    if (error instanceof CrawlResponseTooLargeError) {
      throw error;
    }

    if (controller.signal.reason instanceof CrawlTimeoutError) {
      throw controller.signal.reason;
    }

    if (controller.signal.reason instanceof CrawlResponseTooLargeError) {
      throw controller.signal.reason;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new CrawlTimeoutError(source.slug, timeoutMs);
    }

    throw error;
  } finally {
    timeout.clear();
  }
}
