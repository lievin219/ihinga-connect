import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

describe("back navigation", () => {
  test("Home has no back link", () => {
    mockApi({});
    renderWithProviders(<App />, { path: "/" });
    expect(screen.getByText("Farming made easier")).toBeInTheDocument();
    expect(within(screen.getByRole("main")).queryByRole("button", { name: /Back/ })).not.toBeInTheDocument();
  });

  test("returns to the previous page in the app", async () => {
    mockApi({});
    renderWithProviders(<App />, { path: "/" });
    await userEvent.click(within(screen.getByRole("main")).getByRole("link", { name: "Sign in" }));
    const signInTitle = heading();
    expect(signInTitle).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Back/ }));
    expect(await screen.findByText("Farming made easier")).toBeInTheDocument();
  });

  test("goes Home when the page was opened directly", async () => {
    mockApi({});
    renderWithProviders(<App />, { path: "/login" });
    await userEvent.click(screen.getByRole("button", { name: /Back/ }));
    expect(await screen.findByText("Farming made easier")).toBeInTheDocument();
  });

  test("pages with a parent link straight to it", async () => {
    mockApi({});
    renderWithProviders(<App />, { path: "/forgot-password" });
    expect(screen.getByRole("link", { name: /Back/ })).toHaveAttribute("href", "/login");
  });

  test("not-found and forbidden pages offer a way back", async () => {
    mockApi({});
    renderWithProviders(<App />, { path: "/no-such-page" });
    expect(screen.getByText("This page does not exist.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Back/ }));
    expect(await screen.findByText("Farming made easier")).toBeInTheDocument();
  });

  test("a signed-in user without access can go back", () => {
    signIn("customer");
    mockApi({});
    renderWithProviders(<App />, { path: "/admin" });
    expect(screen.getByRole("button", { name: /Back/ })).toBeInTheDocument();
  });
});
