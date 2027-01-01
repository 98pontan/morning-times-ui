import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { SectionPage } from "./SectionPage";

const section = { id: 4, slug: "ekonomi", name: "Ekonomi", kind: "economy", enabled: true, position: 0, settings: {} };
const market = {
  updated_at: "2026-11-12T13:55:00+01:00",
  index: { name: "OMX Stockholm 30", symbol: "^OMX", currency: "", last: 3368.7, change_pct: 0.26, returns: {}, spark: [] },
  stocks: [{ name: "TSMC", symbol: "TSM", currency: "USD", last: 339, change_pct: -0.7, returns: {}, spark: [] }],
};
const article = (id: number, title: string) => ({
  id, section_id: 4, source_id: 1, url: `https://example.com/${id}`, title, summary: "", source: "DI",
  published_at: "2026-11-12T10:00:00+01:00", image_url: null, importance: 5, importance_reason: null, watched: [],
});
const articleUrls: string[] = [];

beforeEach(() => {
  articleUrls.length = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const u = new URL(url, "http://x");
    let body: unknown = null;
    if (u.pathname.endsWith("/sections")) body = [section];
    else if (u.pathname.endsWith("/market")) body = market;
    else if (u.pathname.endsWith("/market/chart")) body = { symbol: u.searchParams.get("symbol"), range: "1d", points: [] };
    else if (u.pathname.endsWith("/articles")) {
      articleUrls.push(url);
      body = u.searchParams.get("symbol") === "TSM" ? [article(2, "TSMC höjer prognosen")] : [article(1, "Börsen steg")];
    }
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});

test("clicking a stock shows news about that stock, and the news can go back to all", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/section/ekonomi"]}>
        <Routes>
          <Route path="/section/:slug" element={<SectionPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Börsen steg")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Nyheter" })).toBeInTheDocument();

  fireEvent.click(await screen.findByRole("button", { name: "TSMC" }));
  expect(await screen.findByText("TSMC höjer prognosen")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Nyheter om TSMC" })).toBeInTheDocument();
  const last = new URL(articleUrls[articleUrls.length - 1], "http://x").searchParams;
  expect(last.get("symbol")).toBe("TSM");
  expect(last.get("hours")).toBe("168"); // a week by default for one stock
  expect(screen.getByRole("button", { name: "Vecka" })).toHaveAttribute("aria-pressed", "true");

  fireEvent.click(screen.getByRole("button", { name: "Visa alla nyheter" }));
  expect(await screen.findByText("Börsen steg")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Nyheter" })).toBeInTheDocument();
});
