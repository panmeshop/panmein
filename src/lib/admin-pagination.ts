export const ADMIN_USERS_PAGE_SIZE = 10;

export function adminPageRequest(input: { search?: string; page?: number }) {
  const page = Number(input?.page ?? 1);
  return {
    search: String(input?.search ?? "").trim().slice(0, 100),
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 2147483647) : 1,
  };
}

export function adminPageNumbers(page: number, total: number) {
  const count = Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE));
  const start = Math.max(1, Math.min(page - 2, count - 4));
  return Array.from({ length: Math.min(5, count) }, (_, i) => start + i);
}