// Typed client for the morning-times backend. Types come from src/api/schema.d.ts,
// generated from the backend's OpenAPI schema with `npm run api:types`.
import { accessToken, forgetUser, renew } from "../auth/auth";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Section = Schemas["SectionOut"];
export type SectionIn = Schemas["SectionIn"];
export type SectionPatch = Schemas["SectionPatch"];
export type SectionKind = Schemas["SectionKindOut"];
export type Source = Schemas["SourceOut"];
export type SourceIn = Schemas["SourceIn"];
export type SourcePatch = Schemas["SourcePatch"];
export type Region = Schemas["RegionOut"];
export type StockRow = Schemas["StockRowOut"];
export type MarketOverview = Schemas["MarketOverviewOut"];
export type Chart = Schemas["ChartOut"];
export type WarningArea = Schemas["WarningAreaOut"];
export type WarningLevel = "MESSAGE" | "YELLOW" | "ORANGE" | "RED";
export type WeatherWarning = Schemas["WarningOut"];
export type ForecastStep = Schemas["ForecastStepOut"];
export type DayForecast = Schemas["DayForecastOut"];
export type PlaceForecast = Schemas["PlaceForecastOut"];
export type WeatherOverview = Schemas["WeatherOverviewOut"];
export type WeatherMap = Schemas["WeatherMapOut"];
export type MapRegion = Schemas["MapRegionOut"];
export type EnergyOverview = Schemas["EnergyOverviewOut"];
export type ZonePrices = Schemas["ZonePricesOut"];
export type EnergyLive = Schemas["LiveOut"];
export type Reactor = Schemas["ReactorOut"];
export type EnergyOutlook = Schemas["EnergyOutlookOut"];
export type OutlookDay = Schemas["OutlookDayOut"];
export type ChartRange = "1d" | "1w" | "1m" | "3m" | "ytd" | "1y" | "5y";
export type WatchItem = Schemas["WatchItemOut"];
export type WatchItemIn = Schemas["WatchItemIn"];
export type WatchItemPatch = Schemas["WatchItemPatch"];

/** Filters for the article list and its lead story. `symbol` = only news about that watched stock. */
export type ArticleFilter = { section?: string; sourceId?: number; watchedOnly?: boolean; hours?: number; symbol?: string };
export type Article = Schemas["ArticleOut"];
export type Lead = Schemas["LeadOut"];
export type RelatedArticle = Schemas["RelatedArticleOut"];
export type Alert = Schemas["AlertOut"];
export type BriefJob = Schemas["BriefJobOut"];
export type Brief = Omit<Schemas["BriefOut"], "data"> & { data: BriefData };

// Brief.data is a free-form dict in the API; this is the shape the backend stores.
export interface BriefData {
  content: {
    headline: string;
    intro: string;
    sections: {
      slug: string;
      title: string;
      summary: string;
      highlights: { article_id: number; text: string }[];
    }[];
  };
  articles: Record<string, { url: string; title: string; source: string }>;
  section_names: Record<string, string>;
  // Today's weather from the weather sections; missing in briefs from before the weather section.
  weather?: BriefWeather | null;
}

export interface BriefWeather {
  places: {
    name: string;
    error: string | null;
    now_temp: number | null;
    symbol_text: string;
    min_temp: number | null;
    max_temp: number | null;
    precipitation: number | null;
    max_wind: number | null;
  }[];
  warnings: {
    level: WarningLevel;
    level_name: string;
    event: string;
    area_name: string;
    areas: string[];
    start: string | null;
    end: string | null;
  }[];
}

export interface JobResult {
  [key: string]: unknown;
}

export interface AppConfig {
  summarizer: string;
  jobs: { id: string; next_run: string | null }[];
  settings: {
    ai: { provider: string; gemini_api_key_available: boolean; anthropic_api_key_available: boolean };
    email: { enabled: boolean; recipients: string[]; password_available: boolean };
    scheduler: { brief_time: string; timezone: string };
  };
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface Me {
  username: string;
  name: string;
  email: string | null;
  login_enabled: boolean;
}

async function send(path: string, init: RequestInit, token: string | null) {
  return fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  let response = await send(path, init, token);
  if (response.status === 401 && token) {
    // Expired or revoked: renew once, else continue as a visitor.
    const user = await renew();
    if (user) response = await send(path, init, user.access_token);
    else await forgetUser();
  }
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      const body = await response.json();
      const detail = body?.detail;
      message = typeof detail === "string" ? detail : Array.isArray(detail) ? detail.map((d) => d.msg).join(", ") : message;
    } catch {
      // not JSON: keep the status text
    }
    throw new ApiError(response.status, message);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

const json = (method: string, body?: unknown): RequestInit => ({ method, body: JSON.stringify(body ?? {}) });

export const api = {
  config: () => request<AppConfig>("/config"),
  me: () => request<Me>("/me"),
  sectionKinds: () => request<SectionKind[]>("/section-kinds"),

  sections: () => request<Section[]>("/sections"),
  section: (id: number) => request<Section>(`/sections/${id}`),
  createSection: (body: SectionIn) => request<Section>("/sections", json("POST", body)),
  updateSection: (id: number, body: SectionPatch) => request<Section>(`/sections/${id}`, json("PATCH", body)),
  deleteSection: (id: number) => request<void>(`/sections/${id}`, { method: "DELETE" }),

  sources: (sectionId: number) => request<Source[]>(`/sections/${sectionId}/sources`),
  createSource: (sectionId: number, body: SourceIn) =>
    request<Source>(`/sections/${sectionId}/sources`, json("POST", body)),
  updateSource: (id: number, body: SourcePatch) => request<Source>(`/sources/${id}`, json("PATCH", body)),
  deleteSource: (id: number) => request<void>(`/sources/${id}`, { method: "DELETE" }),

  regions: (sectionId: number) => request<Region[]>(`/sections/${sectionId}/regions`),
  setRegion: (sectionId: number, slug: string, enabled: boolean) =>
    request<Region>(`/sections/${sectionId}/regions/${slug}`, json("PUT", { enabled })),

  market: (sectionId: number) => request<MarketOverview>(`/sections/${sectionId}/market`),
  chart: (symbol: string, range: ChartRange) =>
    request<Chart>(`/market/chart?${new URLSearchParams({ symbol, range })}`),

  weather: (sectionId: number) => request<WeatherOverview>(`/sections/${sectionId}/weather`),
  weatherMap: () => request<WeatherMap>("/weather/map"),
  energy: (sectionId: number) => request<EnergyOverview>(`/sections/${sectionId}/energy`),
  energyOutlook: (sectionId: number) => request<EnergyOutlook>(`/sections/${sectionId}/energy/outlook`),
  warningAreas: (sectionId: number) => request<WarningArea[]>(`/sections/${sectionId}/warning-areas`),
  setWarningArea: (sectionId: number, areaId: number, body: { enabled: boolean; levels?: WarningLevel[] }) =>
    request<WarningArea>(`/sections/${sectionId}/warning-areas/${areaId}`, json("PUT", body)),

  watchItems: (sectionId: number) => request<WatchItem[]>(`/sections/${sectionId}/watch-items`),
  createWatchItem: (sectionId: number, body: WatchItemIn) =>
    request<WatchItem>(`/sections/${sectionId}/watch-items`, json("POST", body)),
  updateWatchItem: (id: number, body: WatchItemPatch) => request<WatchItem>(`/watch-items/${id}`, json("PATCH", body)),
  deleteWatchItem: (id: number) => request<void>(`/watch-items/${id}`, { method: "DELETE" }),
  /** Writes and emails a report preview for the stock now, in the background (202). */
  sendReportPreview: (id: number) => request<{ started: boolean }>(`/watch-items/${id}/report-preview`, { method: "POST" }),

  articles: (params: ArticleFilter & { limit?: number }) => {
    const q = new URLSearchParams();
    if (params.section) q.set("section", params.section);
    if (params.sourceId != null) q.set("source_id", String(params.sourceId));
    if (params.watchedOnly) q.set("watched_only", "true");
    if (params.symbol) q.set("symbol", params.symbol);
    q.set("hours", String(params.hours ?? 24));
    q.set("limit", String(params.limit ?? 100));
    return request<Article[]>(`/articles?${q}`);
  },
  /** The biggest story in a section for the same filters as `articles`; null when there are no articles. */
  lead: (params: ArticleFilter & { section: string }) => {
    const q = new URLSearchParams({ section: params.section, hours: String(params.hours ?? 24) });
    if (params.sourceId != null) q.set("source_id", String(params.sourceId));
    if (params.watchedOnly) q.set("watched_only", "true");
    if (params.symbol) q.set("symbol", params.symbol);
    return request<Lead | null>(`/lead?${q}`);
  },

  briefs: (limit = 30) => request<Brief[]>(`/briefs?limit=${limit}`),
  latestBrief: () => request<Brief>("/briefs/latest"),
  brief: (day: string) => request<Brief>(`/briefs/${day}`),
  /** Starts writing the brief in the background (202); poll briefJob() until running is false. */
  generateBrief: (send = false) => request<BriefJob>(`/briefs/generate?send=${send}`, { method: "POST" }),
  briefJob: () => request<BriefJob>("/briefs/generate/status"),

  alerts: (limit = 20) => request<Alert[]>(`/alerts?limit=${limit}`),
  runIngest: () => request<JobResult>("/jobs/ingest", { method: "POST" }),
  runAlerts: () => request<JobResult>("/jobs/alerts", { method: "POST" }),
};
