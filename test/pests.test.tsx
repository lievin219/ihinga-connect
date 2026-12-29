import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { districts } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const alert = { id: "pa1", cropName: "Maize", kind: "pest", district: "Musanze", advice: "Fall armyworm. Check plants every morning.", farmersAlerted: 12, createdAt: "2026-12-20T08:00:00Z" };

describe("pest and disease warnings", () => {
  test("farmers see warnings for their district and report a problem", async () => {
    signIn("farmer", { district: "Musanze" });
    let mine: unknown[] = [];
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/advice/pests/alerts": { items: [alert] },
      "GET /api/advice/pests/mine": () => ({ items: mine }),
      "POST /api/advice/pests": ({ body }) => {
        mine = [{ id: "r1", ...(body as object), district: "Musanze", channel: "web", status: "new", reviewNote: null, createdAt: "2026-12-21T08:00:00Z" }];
        return { status: 201, body: { report: mine[0] } };
      },
    });
    renderWithProviders(<App />, { path: "/advice/pests" });
    expect(await screen.findByText("Fall armyworm. Check plants every morning.")).toBeInTheDocument();
    expect(screen.getByText("12 farmers warned by SMS")).toBeInTheDocument();
    expect(calls.some((c) => c.path === "/api/advice/pests/alerts?district=Musanze")).toBe(true);

    await userEvent.type(screen.getByLabelText("Crop"), "Beans");
    await userEvent.selectOptions(screen.getByLabelText("What is it?"), "disease");
    await userEvent.type(screen.getByLabelText("What do you see?"), "Brown spots on leaves");
    await userEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText("Thank you. An agronomist will check your report.")).toBeInTheDocument();
    expect(await screen.findByText("Waiting for an agronomist")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ cropName: "Beans", kind: "disease", description: "Brown spots on leaves" });
  });

  test("buyers can read warnings but not report", async () => {
    signIn("customer");
    mockApi({ "GET /api/districts": districts, "GET /api/advice/pests/alerts": { items: [] }, "GET /api/advice/pests/mine": { items: [] } });
    renderWithProviders(<App />, { path: "/advice/pests" });
    expect(await screen.findByText("No warnings in the last 60 days.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send report" })).toBeNull();
  });

  test("an agronomist confirms a report with advice for farmers", async () => {
    signIn("agronomist", { district: "Musanze" });
    const report = { id: "r1", cropName: "Maize", kind: "pest", description: "Worms in maize", district: "Musanze", channel: "sms", status: "new", reviewNote: null, reporter: { id: "f1", fullName: "Jean Habimana" }, similarReports: 3, createdAt: "2026-12-21T08:00:00Z" };
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/advice/pests/queue": { items: [report] },
      "POST /api/advice/pests/r1/review": { report: { ...report, status: "confirmed" }, alert: { ...alert, farmersAlerted: 7 }, confirmedReports: 3 },
    });
    renderWithProviders(<App />, { path: "/advice/pests/queue" });
    expect(await screen.findByText("3 reports of Maize in Musanze within 14 days")).toBeInTheDocument();
    expect(screen.getByText(/Jean Habimana .* by SMS/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Advice sent to farmers by SMS"), "Fall armyworm. Check plants daily.");
    expect(screen.getByText("34/300 characters. Say what it is and what to do.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirm and warn farmers" }));
    expect(await screen.findByText("Confirmed. 7 farmers were warned.")).toBeInTheDocument();
    await waitFor(() => expect(calls.find((c) => c.method === "POST")!.body).toEqual({ decision: "confirmed", advice: "Fall armyworm. Check plants daily." }));
  });

  test("farmers cannot open the review queue", async () => {
    signIn("farmer");
    mockApi({});
    renderWithProviders(<App />, { path: "/advice/pests/queue" });
    expect(await screen.findByText("Your account cannot open this page.")).toBeInTheDocument();
  });
});
