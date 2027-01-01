import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { SectionSettingsPage } from "./SectionSettingsPage";

const section = { id: 4, slug: "ekonomi", name: "Ekonomi", kind: "economy", enabled: true, position: 0, settings: { move_threshold_pct: 5 } };
const items = [
  { id: 1, section_id: 4, type: "stock", name: "Volvo", symbol: "VOLV-B.ST", keywords: [], settings: {}, enabled: true },
  { id: 2, section_id: 4, type: "stock", name: "Saab", symbol: "SAAB-B.ST", keywords: [], settings: { move_threshold_pct: 4, note: "x" }, enabled: true },
  { id: 3, section_id: 4, type: "keyword", name: "Riksbanken", symbol: null, keywords: [], settings: {}, enabled: true },
];
const patches: { url: string; body: unknown }[] = [];

beforeEach(() => {
  patches.length = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") patches.push({ url, body: JSON.parse(String(init.body)) });
    const body = url.endsWith("/sections") ? [section]
      : url.endsWith("/watch-items") ? items
      : url.endsWith("/section-kinds") ? [{ kind: "economy", description: "", item_types: ["keyword", "stock"] }]
      : url.includes("/watch-items/") ? items[0]
      : [];
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/settings/sections/4"]}>
        <Routes>
          <Route path="/settings/sections/:id" element={<SectionSettingsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test("a stock's alert threshold can be changed or reset to the section default in place", async () => {
  renderPage();
  const volvo = await screen.findByLabelText("Larmgräns i procent för Volvo");
  const saab = screen.getByLabelText("Larmgräns i procent för Saab");
  expect(volvo).toHaveValue(null);
  expect(volvo).toHaveAttribute("placeholder", "5 (standard)");
  expect(saab).toHaveValue(4);
  expect(screen.queryByLabelText("Larmgräns i procent för Riksbanken")).not.toBeInTheDocument();

  fireEvent.change(volvo, { target: { value: "3.5" } });
  fireEvent.submit(volvo.closest("form")!);
  // Saab: clearing removes the override but keeps its other settings.
  fireEvent.change(saab, { target: { value: "" } });
  fireEvent.submit(saab.closest("form")!);

  await vi.waitFor(() => expect(patches).toHaveLength(2));
  expect(patches[0]).toEqual({ url: "/api/watch-items/1", body: { settings: { move_threshold_pct: 3.5 } } });
  expect(patches[1]).toEqual({ url: "/api/watch-items/2", body: { settings: { note: "x" } } });
});

test("each stock chooses nothing, a notice or an analysis before reports, and an analysis can be sent now", async () => {
  const posts: string[] = [];
  const fetchMock = vi.mocked(fetch);
  const original = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (url, init) => {
    if (init?.method === "POST") posts.push(String(url));
    return original(url, init);
  });
  renderPage();
  const saab = await screen.findByLabelText("Inför rapport för Saab");
  expect(saab).toHaveValue("notice"); // default
  expect(screen.queryByLabelText("Inför rapport för Riksbanken")).not.toBeInTheDocument();

  fireEvent.change(saab, { target: { value: "analysis" } });
  await vi.waitFor(() => expect(patches).toHaveLength(1));
  // Keeps the stock's other settings.
  expect(patches[0]).toEqual({ url: "/api/watch-items/2", body: { settings: { move_threshold_pct: 4, note: "x", report_alert: "analysis" } } });

  fireEvent.click(screen.getAllByRole("button", { name: "Skicka analys nu" })[0]);
  await vi.waitFor(() => expect(posts).toContain("/api/watch-items/1/report-preview"));
  expect(await screen.findByText("Skickas till din e-post om en stund")).toBeInTheDocument();
});

test("the report choice reads the 0.2.4 on/off setting", async () => {
  const { reportMode } = await import("./SectionSettingsPage");
  expect(reportMode({})).toBe("notice");
  expect(reportMode({ report_preview: true })).toBe("analysis");
  expect(reportMode({ report_preview: true, report_alert: "none" })).toBe("none");
});

test("the Yahoo Finance source links one feed per followed stock", async () => {
  const fetchMock = vi.mocked(fetch);
  const original = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (url, init) => {
    if (String(url).endsWith("/sources"))
      return new Response(JSON.stringify([{ id: 9, section_id: 4, name: "Yahoo Finance", kind: "yahoo", enabled: true,
        url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s={symbol}&region=US&lang=en-US",
        last_fetched_at: null, last_error: null }]), { status: 200, headers: { "Content-Type": "application/json" } });
    return original(url, init);
  });
  renderPage();
  const volvo = await screen.findByRole("link", { name: "VOLV-B.ST" });
  expect(volvo).toHaveAttribute("href", "https://feeds.finance.yahoo.com/rss/2.0/headline?s=VOLV-B.ST&region=US&lang=en-US");
  expect(screen.getByRole("link", { name: "SAAB-B.ST" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "+ Lägg till Yahoo Finance" })).not.toBeInTheDocument();
});
