import { describe, expect, mock, test } from "bun:test";
import { cached } from "../sessionCache";

// The cache is module state shared by every test file in the run: each test uses its own URL.
describe("cached", () => {
  test("a second call for the same URL shares the first request", async () => {
    const load = mock(() => Promise.resolve("body"));
    const first = cached("test://shared", load);
    const second = cached("test://shared", load);
    expect(second).toBe(first);
    expect(await second).toBe("body");
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("a URL already loaded is served without loading again", async () => {
    const load = mock(() => Promise.resolve("body"));
    await cached("test://served", load);
    expect(await cached("test://served", load)).toBe("body");
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("a failed request is dropped, so the next call retries", async () => {
    const failing = mock(() => Promise.reject(new Error("offline")));
    await expect(cached("test://retry", failing)).rejects.toThrow("offline");
    const load = mock(() => Promise.resolve("body"));
    expect(await cached("test://retry", load)).toBe("body");
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("different URLs load separately", async () => {
    const load = mock((url: string) => Promise.resolve(url));
    expect(await cached("test://a", () => load("a"))).toBe("a");
    expect(await cached("test://b", () => load("b"))).toBe("b");
    expect(load).toHaveBeenCalledTimes(2);
  });
});
