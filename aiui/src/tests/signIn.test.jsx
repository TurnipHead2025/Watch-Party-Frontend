import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "../App";
import AttachmentBar from "../components/AttachmentBar";

// Keep chat requests out of this test, but render the real sign-out control.
vi.mock("../pages/Chat", () => ({
  default: ({ profile }) => (
    <>
      <p>Chat for {profile}</p>
      <AttachmentBar />
    </>
  ),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("keeps chat hidden until a passcode creates a session, and signs out", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ profile: "sheri" }))
    .mockResolvedValueOnce(Response.json({ profile: "sheri" }))
    .mockResolvedValueOnce(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  const passcode = await screen.findByLabelText("Passcode");
  expect(passcode).toHaveAttribute("type", "password");
  expect(screen.queryByText("Chat for sheri")).not.toBeInTheDocument();
  fireEvent.change(passcode, { target: { value: "test-passcode" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Chat for sheri")).toBeInTheDocument();
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    "/auth/session", "/auth/login", "/auth/session",
  ]);
  expect(fetchMock.mock.calls[1][1]).toMatchObject({
    method: "POST",
    body: JSON.stringify({ passcode: "test-passcode" }),
  });

  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  const signIn = await screen.findByRole("main");
  expect(within(signIn).getByLabelText("Passcode")).toHaveValue("");
  expect(screen.queryByText("Chat for sheri")).not.toBeInTheDocument();
  expect(fetchMock.mock.calls[3][0]).toBe("/auth/logout");
  expect(fetchMock.mock.calls[3][1]).toMatchObject({ method: "POST" });
});

it("shows a rejected passcode without opening chat", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 401 }));
  render(<App />);

  fireEvent.change(await screen.findByLabelText("Passcode"), { target: { value: "incorrect" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect passcode.");
  expect(screen.queryByText(/^Chat for/)).not.toBeInTheDocument();
});

it("restores a signed-in profile on load", async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ profile: "instructor_1" }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  expect(await screen.findByText("Chat for instructor_1")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText("Passcode")).not.toBeInTheDocument();
});
