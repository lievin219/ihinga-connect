import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { loadSession } from "../src/api/client";
import { App } from "../src/App";
import { normalizePhone } from "../src/lib/phone";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const districts = { items: [{ name: "Musanze", province: "Northern" }, { name: "Huye", province: "Southern" }] };
const apiUser = {
  id: "u1", fullName: "Aline Uwase", phone: "+250788123456", email: "aline@example.com", district: "Musanze",
  sector: null, preferredLanguage: "rw", role: "farmer", emailVerified: false, createdAt: "2026-01-01",
};

describe("phone numbers", () => {
  test("local formats become international", () => {
    expect(normalizePhone("0788 123 456")).toBe("+250788123456");
    expect(normalizePhone("250788123456")).toBe("+250788123456");
    expect(normalizePhone("+250 788-123-456")).toBe("+250788123456");
    expect(normalizePhone("12")).toBeNull();
  });
});

describe("authentication", () => {
  test("signing in stores the session, switches to the user's language and goes home", async () => {
    const calls = mockApi({
      "POST /api/auth/login": { accessToken: "abc", tokenType: "Bearer", expiresIn: 900, user: apiUser },
    });
    renderWithProviders(<App />, { path: "/login" });
    await userEvent.type(screen.getByLabelText("Phone number"), "0788123456");
    await userEvent.type(screen.getByLabelText("Password"), "a-long-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Murakaza neza, Aline" })).toBeInTheDocument();
    expect(calls[0].body).toEqual({ phone: "+250788123456", password: "a-long-password" });
    expect(loadSession()?.accessToken).toBe("abc");
  });

  test("wrong credentials show the API message", async () => {
    mockApi({ "POST /api/auth/login": { status: 401, body: { error: "Invalid phone number or password." } } });
    renderWithProviders(<App />, { path: "/login" });
    await userEvent.type(screen.getByLabelText("Phone number"), "0788123456");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Invalid phone number or password.")).toBeInTheDocument();
  });

  test("registration checks the form, sends consent and language, then asks to sign in", async () => {
    const calls = mockApi({
      "GET /api/districts": districts,
      "POST /api/auth/register": { status: 201, body: { message: "Account created.", user: apiUser } },
    });
    renderWithProviders(<App />, { path: "/register" });
    await userEvent.click(screen.getByLabelText(/^Buyer/));
    await userEvent.type(screen.getByLabelText("Full name"), "Aline Uwase");
    await userEvent.type(screen.getByLabelText("Phone number"), "0788123456");
    await userEvent.type(screen.getByLabelText("Email"), "aline@example.com");
    await screen.findByRole("option", { name: "Huye" });
    await userEvent.selectOptions(screen.getByLabelText("District"), "Huye");
    await userEvent.type(screen.getByLabelText("Password"), "short");
    await userEvent.type(screen.getByLabelText("Repeat password"), "short");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("The password must be at least 12 characters.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);

    await userEvent.clear(screen.getByLabelText("Password"));
    await userEvent.clear(screen.getByLabelText("Repeat password"));
    await userEvent.type(screen.getByLabelText("Password"), "a-long-password");
    await userEvent.type(screen.getByLabelText("Repeat password"), "a-long-password");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(/Account created\. We sent a verification link/)).toBeInTheDocument();
    const register = calls.find((c) => c.method === "POST")!;
    expect(register.body).toMatchObject({
      role: "customer", phone: "+250788123456", district: "Huye", preferredLanguage: "en", acceptPrivacyPolicy: true,
    });
  });

  test("the email link is verified once", async () => {
    const calls = mockApi({ "POST /api/auth/verify-email": { message: "Email verified." } });
    renderWithProviders(<App />, { path: "/verify-email?token=tok123" });
    expect(await screen.findByText("Your email is verified.")).toBeInTheDocument();
    expect(calls.filter((c) => c.path === "/api/auth/verify-email")).toHaveLength(1);
    expect(calls[0].body).toEqual({ token: "tok123" });
  });

  test("resetting the password sends the token from the link", async () => {
    const calls = mockApi({ "POST /api/auth/reset-password": { message: "Password reset." } });
    renderWithProviders(<App />, { path: "/reset-password?token=reset1" });
    await userEvent.type(screen.getByLabelText("New password"), "another-long-pass");
    await userEvent.type(screen.getByLabelText("Repeat password"), "another-long-pass");
    await userEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(await screen.findByText("Password reset.")).toBeInTheDocument();
    expect(calls[0].body).toEqual({ token: "reset1", password: "another-long-pass" });
  });

  test("private pages send guests to sign in", async () => {
    renderWithProviders(<App />, { path: "/account" });
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  test("the account page saves profile changes and language", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/districts": districts,
      "PATCH /api/auth/me": ({ body }) => ({ user: { ...apiUser, ...(body as object), emailVerified: true } }),
    });
    renderWithProviders(<App />, { path: "/account" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Language" }), "rw");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByText("Umwirondoro wawe wavuguruwe.")).toBeInTheDocument());
    expect(calls.find((c) => c.method === "PATCH")!.body).toMatchObject({ preferredLanguage: "rw", sector: null });
  });
});
