import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const question = {
  id: "88888888-8888-4888-8888-888888888888", farmerId: "farmer-1", cropName: "Beans", body: "Brown spots on bean leaves",
  channel: "web", language: "en", district: "Musanze", status: "suggested", createdAt: "2026-12-01T08:00:00Z", escalatedAt: null, answeredAt: null,
};

describe("advice", () => {
  test("a farmer asks; matching advice is suggested; 'no' sends it to an agronomist", async () => {
    signIn("farmer", { id: "farmer-1" });
    const calls = mockApi({
      "POST /api/advice/questions": { status: 201, body: { question, suggestedArticles: [{ id: "a1", title: "Bean rust", topic: "disease", crop: "Beans" }] } },
      [`POST /api/advice/questions/${question.id}/feedback`]: { question: { ...question, status: "escalated" } },
    });
    renderWithProviders(<App />, { path: "/advice/ask" });
    await userEvent.type(screen.getByLabelText("Your question"), "Brown spots on bean leaves");
    await userEvent.type(screen.getByLabelText("Crop (optional)"), "Beans");
    await userEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(await screen.findByRole("link", { name: /Bean rust/ })).toHaveAttribute("href", "/advice/articles/a1");

    await userEvent.click(screen.getByRole("button", { name: "No, ask a person" }));
    expect(await screen.findByText(/sent to an agronomist/)).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith("/feedback"))!.body).toEqual({ resolved: false });
  });

  test("agronomists answer questions from the queue", async () => {
    signIn("agronomist");
    const escalated = { ...question, status: "escalated" };
    let answered = false;
    const calls = mockApi({
      "GET /api/advice/questions/queue": { items: [escalated] },
      [`GET /api/advice/questions/${question.id}`]: () => ({
        question: answered ? { ...escalated, status: "answered" } : escalated,
        answers: answered ? [{ id: "x", body: "Spray copper fungicide.", author: { fullName: "Dr. Mukamana", role: "agronomist" }, createdAt: "2026-12-02T00:00:00Z" }] : [],
        suggestedArticles: [],
      }),
      [`POST /api/advice/questions/${question.id}/answers`]: () => { answered = true; return { status: 201, body: { question: {} } }; },
    });
    renderWithProviders(<App />, { path: "/advice/questions" });
    await userEvent.click(await screen.findByText("Brown spots on bean leaves"));
    await userEvent.type(await screen.findByLabelText("Your answer"), "Spray copper fungicide.");
    await userEvent.click(screen.getByRole("button", { name: "Send answer" }));
    expect(await screen.findByText("Dr. Mukamana · Agronomist", { exact: false })).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ body: "Spray copper fungicide." });
  });

  test("recording a planting shows the tips that will come by SMS", async () => {
    signIn("farmer");
    let items: unknown[] = [];
    mockApi({
      "GET /api/advice/plantings/mine": () => ({ items }),
      "POST /api/advice/plantings": ({ body }) => {
        const planting = { id: "p1", ...(body as object), areaHectares: null, district: "Musanze", inputsUsed: null, notes: null, status: "growing", harvestedOn: null, harvestQuantityKg: null, createdAt: "" };
        items = [planting];
        return { status: 201, body: { planting, upcomingTips: [{ dueOn: "2026-12-20", message: "Weed your beans now." }] } };
      },
    });
    renderWithProviders(<App />, { path: "/advice/plantings" });
    await userEvent.type(screen.getByLabelText("Crop"), "Beans");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Weed your beans now.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Record harvest" })).toBeInTheDocument());
  });

  test("farmers have Advice in the bottom bar", async () => {
    signIn("farmer");
    mockApi({ "GET /api/notifications": { items: [], unreadCount: 0 } });
    renderWithProviders(<App />);
    const bar = screen.getAllByRole("navigation").find((nav) => nav.classList.contains("bottombar"))!;
    expect(within(bar).getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Farm inputs", "My harvests", "Farming advice", "Group orders"]);
  });
});
