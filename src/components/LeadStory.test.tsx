import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Lead } from "../api/client";
import { LeadStory } from "./LeadStory";

const lead: Lead = {
  article: {
    id: 1, section_id: 5, source_id: 2, url: "https://www.dn.se/busch", source: "DN Politik",
    title: "Ebba Busch blir utrikesminister",
    summary: "Kristdemokraternas partiledare tar över UD efter regeringsombildningen.",
    published_at: "2026-12-09T09:00:00+01:00", image_url: "https://img.example.com/busch.jpg",
    importance: 10, importance_reason: "New foreign minister", watched: ["Riksdagen"],
  },
  related: [{ title: "Busch ny utrikesminister", url: "https://www.svt.se/busch", source: "SVT Inrikes", published_at: "2026-12-09T09:10:00+01:00" }],
};

test("shows the lead with picture, ingress, link and the same story from other sources", () => {
  const { container } = render(<LeadStory lead={lead} />);
  expect(screen.getByRole("heading", { name: "Ebba Busch blir utrikesminister" })).toBeInTheDocument();
  expect(screen.getByText(/tar över UD/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Läs hela artikeln hos DN Politik/ })).toHaveAttribute("href", "https://www.dn.se/busch");
  expect(screen.getByRole("link", { name: "Busch ny utrikesminister" })).toBeInTheDocument();
  expect(screen.getByText("Riksdagen")).toBeInTheDocument();

  const img = container.querySelector("img")!;
  expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
  fireEvent.error(img); // a broken picture is dropped, the lead stays
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".lead.no-image")).not.toBeNull();
});
