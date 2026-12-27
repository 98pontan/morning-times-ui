import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import type { BriefJob } from "./client";
import { useBriefJob } from "./hooks";

const idle: BriefJob = { started: false, running: false, started_at: null, finished_at: null, date: null, error: null };
let job: BriefJob = { ...idle };
const calls: string[] = [];

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  job = { ...idle };
  calls.length = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (init?.method === "POST") job = { ...job, started: true, running: true, date: "2026-12-27" };
    const body = url.includes("/briefs/generate") ? job : [];
    return new Response(JSON.stringify(body), { status: url.endsWith("send=false") ? 202 : 200, headers: { "Content-Type": "application/json" } });
  }));
});
afterEach(() => vi.useRealTimers());

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

test("the brief is started in the background and polled until it is done", async () => {
  const { result } = renderHook(() => useBriefJob(), { wrapper });
  await waitFor(() => expect(calls).toContain("GET /api/briefs/generate/status"));
  expect(result.current.isPending).toBe(false);

  act(() => result.current.mutate());
  await waitFor(() => expect(result.current.isPending).toBe(true)); // stays busy while the server writes

  job = { ...job, running: false, finished_at: "2026-12-27T09:10:00Z" };
  await act(() => vi.advanceTimersByTimeAsync(3500)); // next poll sees it finished
  await waitFor(() => expect(result.current.isPending).toBe(false));
  expect(result.current.error).toBeNull();
});

test("a failed run started here is reported", async () => {
  const { result } = renderHook(() => useBriefJob(), { wrapper });
  act(() => result.current.mutate());
  await waitFor(() => expect(result.current.isPending).toBe(true));
  job = { ...job, running: false, error: "all providers failed" };
  await act(() => vi.advanceTimersByTimeAsync(3500));
  await waitFor(() => expect(result.current.error?.message).toBe("all providers failed"));
});
