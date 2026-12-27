import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { parseRegistry } from "../src/features/verify/VerifyPages";
import { districts } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

describe("product verification", () => {
  test("anyone can check a code; unknown codes lead to a report", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/verify/products/FAKE123": { code: "FAKE123", result: "unknown", advice: "x" },
      "GET /api/districts": districts,
      "POST /api/verify/reports": { status: 201, body: { report: {} } },
    });
    renderWithProviders(<App />, { path: "/verify" });
    await userEvent.type(screen.getByLabelText("Code on the package"), "fake123");
    await userEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Not registered: may be fake")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Report this product" }));
    expect(await screen.findByLabelText("Product code")).toHaveValue("FAKE123");
    await userEvent.type(screen.getByLabelText("What happened"), "Bought at Kinigi market, bag half full of sand.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/Your report was sent/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({
      productCode: "FAKE123", description: "Bought at Kinigi market, bag half full of sand.", district: "Musanze",
    });
  });

  test("genuine codes show the product in Kinyarwanda", async () => {
    localStorage.setItem("ihinga.language", "rw");
    mockApi({
      "GET /api/verify/products/ABC123": {
        code: "ABC123", result: "genuine", batchNumber: "B-7", expiresOn: "2027-05-01",
        product: { id: "p", name: "Maize seed H629", category: "seed", manufacturer: "Seed Co", registrationNumber: null },
      },
    });
    renderWithProviders(<App />, { path: "/verify" });
    await userEvent.type(screen.getByLabelText("Kode iri ku gipfunyika"), "ABC123");
    await userEvent.click(screen.getByRole("button", { name: "Genzura" }));
    expect(await screen.findByText("Igicuruzwa cy'umwimerere")).toBeInTheDocument();
    expect(screen.getByText("Maize seed H629")).toBeInTheDocument();
  });

  test("a seller check shows the official registry", async () => {
    mockApi({
      "GET /api/verify/sellers": {
        officialRegistry: [{ licenseNumber: "RAB-1", businessName: "Agro Musanze", district: "Musanze", validUntil: "2025-01-01", isCurrent: false }],
        ihingaSellers: [],
      },
    });
    renderWithProviders(<App />, { path: "/verify" });
    await userEvent.click(screen.getByRole("tab", { name: "Check a seller" }));
    await userEvent.type(screen.getByLabelText("Licence number or shop name"), "Agro");
    await userEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Licence expired")).toBeInTheDocument();
  });

  test("officials update a report's status", async () => {
    signIn("government_agent");
    const report = {
      id: "r1", reporter: { id: "f", fullName: "Alice" }, sellerUserId: null, sellerName: "Shop X", productCode: null, productName: "DAP",
      description: "Half sand.", district: "Musanze", photoUrl: null, status: "new", resolutionNote: null, createdAt: "2026-12-01T00:00:00Z",
    };
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/verify/reports": { items: [report] },
      "PATCH /api/verify/reports/r1": { report: { ...report, status: "confirmed" } },
    });
    renderWithProviders(<App />, { path: "/verify/reports" });
    await userEvent.selectOptions(await screen.findByLabelText("Status", { selector: "form select" }), "confirmed");
    await userEvent.type(screen.getByLabelText("Note to the farmer (optional)"), "Seller fined.");
    await userEvent.click(screen.getByRole("button", { name: "Update" }));
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ status: "confirmed", note: "Seller fined." });
  });

  test("registry lines are parsed and checked", () => {
    expect(parseRegistry("RAB-1, Agro, Musanze, 2027-01-01\nRAB-2, Shop")).toEqual([
      { licenseNumber: "RAB-1", businessName: "Agro", district: "Musanze", validUntil: "2027-01-01" },
      { licenseNumber: "RAB-2", businessName: "Shop" },
    ]);
    expect(parseRegistry("only-licence")).toEqual([{ error: 1 }]);
  });
});
