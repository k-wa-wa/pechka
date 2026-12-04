import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { advanceNavigationStack, useNavigationHistory } from "./navigationHistory";

describe("advanceNavigationStack", () => {
  it("initializes stack with initial pathname at index 0", () => {
    const next = advanceNavigationStack({ stack: [], index: 0 }, "/", false);
    expect(next).toEqual({ stack: ["/"], index: 0 });
  });

  it("returns same state when pathname does not change", () => {
    const initial = { stack: ["/", "/channels/bluray"], index: 1 };
    expect(advanceNavigationStack(initial, "/channels/bluray", false)).toBe(initial);
  });

  it("pushes new pathname and truncates forward entries", () => {
    const state = { stack: ["/", "/channels/bluray", "/contents/vid001"], index: 1 };
    const next = advanceNavigationStack(state, "/admin", false);
    expect(next).toEqual({ stack: ["/", "/channels/bluray", "/admin"], index: 2 });
  });

  it("moves backward and forward along stack when isBack is true", () => {
    const state = { stack: ["/", "/channels/bluray", "/contents/vid001"], index: 2 };
    const back1 = advanceNavigationStack(state, "/channels/bluray", true);
    expect(back1.index).toBe(1);

    const forward = advanceNavigationStack(back1, "/contents/vid001", true);
    expect(forward.index).toBe(2);

    const jumpBack = advanceNavigationStack(forward, "/", true);
    expect(jumpBack.index).toBe(0);
  });

  it("replaces previous slot when back destination is outside recorded stack", () => {
    const state = { stack: ["/", "/channels/bluray"], index: 1 };
    const next = advanceNavigationStack(state, "/other", true);
    expect(next).toEqual({ stack: ["/other", "/channels/bluray"], index: 0 });
  });
});

describe("useNavigationHistory", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("tracks forward navigation and back navigation via markBackNavigation", () => {
    const { result, rerender } = renderHook(({ path }) => useNavigationHistory(path), {
      initialProps: { path: "/" },
    });

    expect(result.current.canGoBack).toBe(false);

    rerender({ path: "/channels/bluray" });
    expect(result.current.canGoBack).toBe(true);

    rerender({ path: "/contents/vid001" });
    expect(result.current.canGoBack).toBe(true);

    act(() => {
      result.current.markBackNavigation();
    });
    rerender({ path: "/channels/bluray" });
    expect(result.current.canGoBack).toBe(true);

    act(() => {
      result.current.markBackNavigation();
    });
    rerender({ path: "/" });
    expect(result.current.canGoBack).toBe(false);
  });

  it("tracks browser popstate events and expires stale markBackNavigation timer", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ path }) => useNavigationHistory(path), {
      initialProps: { path: "/" },
    });

    rerender({ path: "/admin" });
    expect(result.current.canGoBack).toBe(true);

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    rerender({ path: "/" });
    expect(result.current.canGoBack).toBe(false);

    // Timer expires if navigation does not happen within 500ms
    act(() => {
      result.current.markBackNavigation();
      vi.advanceTimersByTime(500);
    });
    rerender({ path: "/admin" });
    expect(result.current.canGoBack).toBe(true);
  });

  it("clears pending popstate flag via timer when pathname stays unchanged (e.g. query change)", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ path }) => useNavigationHistory(path), {
      initialProps: { path: "/" },
    });

    // Simulate query-only popstate on "/" (pathname does not change)
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
      vi.advanceTimersByTime(500);
    });

    // Subsequent forward navigation to /contents/vid001 must push onto stack (canGoBack=true)
    rerender({ path: "/contents/vid001" });
    expect(result.current.canGoBack).toBe(true);

    // And going back returns to "/"
    act(() => {
      result.current.markBackNavigation();
    });
    rerender({ path: "/" });
    expect(result.current.canGoBack).toBe(false);
  });
});
