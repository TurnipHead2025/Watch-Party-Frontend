import { describe, expect, test } from "vitest";
import { findCompletedPendingTurn, normalizeHistory } from "../utils/chatHistory";

describe("chat history helpers", () => {
  test("normalizes the WPAserver user and assistant history fields", () => {
    expect(normalizeHistory([
      { user: "Hello", assistant: "Hi there" },
    ])).toEqual([
      { sender: "Human", text: "Hello" },
      { sender: "Theater Ghost", text: "Hi there" },
    ]);
  });

  test("continues to read earlier Sheri and Ghost history entries", () => {
    expect(normalizeHistory([
      { Sheri: "Hello", Ghost: "Hi there" },
    ])).toEqual([
      { sender: "Human", text: "Hello" },
      { sender: "Theater Ghost", text: "Hi there" },
    ]);
  });

  test("does not mistake an older identical message for the pending turn", () => {
    const history = [
      { user: "Same text", assistant: "Earlier response" },
      { user: "Same text" },
    ];

    expect(findCompletedPendingTurn(history, {
      message: "Same text",
      historyLength: 1,
    })).toBeNull();
  });

  test("finds the completed response appended for a pending turn", () => {
    const completed = { user: "New message", assistant: "New reply", tokens: 17 };

    expect(findCompletedPendingTurn([
      { user: "Earlier", assistant: "Earlier reply" },
      completed,
    ], {
      message: "New message",
      historyLength: 1,
    })).toBe(completed);
  });
});
