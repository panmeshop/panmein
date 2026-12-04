import { describe, expect, test } from "bun:test";
import { ADMIN_USERS_PAGE_SIZE, adminPageNumbers, adminPageRequest } from "./admin-pagination";

describe("admin user pagination", () => {
  test("each page holds 10 users and every user remains reachable", () => {
    expect(ADMIN_USERS_PAGE_SIZE).toBe(10);
    expect(adminPageNumbers(1, 50)).toEqual([1, 2, 3, 4, 5]);
    expect(adminPageNumbers(101, 1001)).toEqual([97, 98, 99, 100, 101]);
    expect(adminPageNumbers(2, 11)).toEqual([1, 2]);
  });
  test("page requests preserve search and default invalid pages to one", () => {
    expect(adminPageRequest({ search: " person@example.test ", page: 4 })).toEqual({ search: "person@example.test", page: 4 });
    expect(adminPageRequest({ page: -1 }).page).toBe(1);
    expect(adminPageRequest({ page: 1.5 }).page).toBe(1);
    expect(adminPageNumbers(1, 0)).toEqual([1]);
  });
});