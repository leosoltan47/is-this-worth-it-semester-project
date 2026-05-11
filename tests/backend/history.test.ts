import { describe, expect, it, vi } from "vitest";

import { HISTORY_PAGE_SIZE, loadCursorPage } from "../../convex/historyPagination";

describe("history pagination", () => {
  it("walks cursor pages until it reaches the requested page", async () => {
    const entries = Array.from({ length: 45 }, (_, index) => `history-${index + 1}`);
    const loadPage = vi.fn(async (cursor: string | null) => {
      const start = cursor === null ? 0 : Number(cursor);
      const page = entries.slice(start, start + HISTORY_PAGE_SIZE);

      return {
        page,
        isDone: start + HISTORY_PAGE_SIZE >= entries.length,
        continueCursor: String(start + page.length),
      };
    });

    const page = await loadCursorPage({
      page: 1,
      loadPage,
    });

    expect(page).toHaveLength(20);
    expect(page[0]).toBe("history-21");
    expect(page[19]).toBe("history-40");
    expect(loadPage).toHaveBeenCalledTimes(2);
  });
});
