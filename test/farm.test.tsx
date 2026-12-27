import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const summary = {
  currentSeason: "2026B",
  seasons: [
    { season: "2026B", plantings: 2, hectares: 0.5, harvestKg: 900, inputSpendRwf: 12000, salesRwf: 150000, questions: 1, salesChangeRwf: 30000 },
    { season: "2026A", plantings: 1, hectares: 0.25, harvestKg: 300, inputSpendRwf: 5000, salesRwf: 120000, questions: 0, salesChangeRwf: null },
  ],
  whatWorked: [{ cropName: "Beans", bestYieldKgPerHectare: 1800, season: "2026B", plantingId: "p1" }],
  alerts: [{ type: "counterfeit_confirmed", subject: "Fake NPK", date: "2026-12-01" }],
};

describe("farm record", () => {
  test("shows season totals, change from last season, what worked and alerts", async () => {
    signIn("farmer");
    mockApi({ "GET /api/farmers/me/summary": summary });
    renderWithProviders(<App />, { path: "/farm" });
    expect(await screen.findByText("Current season: 2026B")).toBeInTheDocument();
    expect(screen.getByText(/30,000 .* more than last season/)).toBeInTheDocument();
    expect(screen.getByText("Beans: 1,800 kg per hectare in 2026B")).toBeInTheDocument();
    expect(screen.getByText(/Fake product confirmed in your district: Fake NPK/)).toBeInTheDocument();
  });

  test("timeline lists events with links and filters by season", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/farmers/me/summary": summary,
      "GET /api/farmers/me/timeline": {
        season: null,
        events: [
          { type: "planted", date: "2026-03-01", plantingId: "p1", cropName: "Beans", areaHectares: "0.25" },
          { type: "got_paid", date: "2026-06-10", payoutId: "x", amountRwf: 120000, groupOrderId: "o1" },
          { type: "listed_harvest", date: "2026-05-01", listingId: "l1", cropName: "Beans" },
        ],
      },
    });
    renderWithProviders(<App />, { path: "/farm" });
    await userEvent.click(await screen.findByRole("tab", { name: "Timeline" }));
    expect(await screen.findByRole("link", { name: "Planted Beans" })).toHaveAttribute("href", "/advice/plantings");
    expect(screen.getByRole("link", { name: "Listed Beans for sale" })).toHaveAttribute("href", "/market/listings/l1");
    expect(screen.getByRole("link", { name: "Received payment" })).toHaveAttribute("href", "/payments");

    await userEvent.selectOptions(screen.getByLabelText("Season"), "2026A");
    await screen.findByRole("link", { name: "Planted Beans" });
    expect(calls.some((c) => c.path.includes("season=2026A"))).toBe(true);
  });

  test("only farmers can open it", async () => {
    signIn("customer");
    mockApi({});
    renderWithProviders(<App />, { path: "/farm" });
    expect(await screen.findByText("Your account cannot open this page.")).toBeInTheDocument();
  });
});
