export const HISTORY_PAGE_SIZE = 20;

export async function loadCursorPage<T>(args: {
  page: number;
  loadPage(cursor: string | null): Promise<{
    page: T[];
    isDone: boolean;
    continueCursor: string;
  }>;
}) {
  let cursor: string | null = null;

  for (let currentPage = 0; currentPage <= args.page; currentPage += 1) {
    const result = await args.loadPage(cursor);

    if (currentPage === args.page) {
      return result.page;
    }

    if (result.isDone) {
      return [];
    }

    cursor = result.continueCursor;
  }

  return [];
}
