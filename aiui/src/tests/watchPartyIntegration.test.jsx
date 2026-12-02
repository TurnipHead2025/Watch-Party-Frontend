import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import Chat from "../pages/Chat";

vi.mock("../components/MessageList", () => ({
  default: ({ messages }) => (
    <div>
      {messages.map((message, index) => (
        <p key={index}>{message.sender}: {message.text}</p>
      ))}
    </div>
  ),
}));

vi.mock("../components/InputBar", () => ({
  default: ({ inputBox, setInputBox, onSend }) => (
    <div>
      <textarea aria-label="Chat message" value={inputBox} onChange={(event) => setInputBox(event.target.value)} />
      <button type="button" onClick={onSend}>Send chat</button>
    </div>
  ),
}));

vi.mock("../components/TokenCounter", () => ({ default: () => null }));

function jsonResponse(data) {
  return {
    ok: true,
    status: 200,
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

describe("AIUI Watch Party integration", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
      if (url === "/history") return jsonResponse([]);
      if (url === "/watch-party-api/productions?size=100&sort=title,asc") {
        return jsonResponse({ content: [{ id: 1, title: "Hamilton" }] });
      }
      if (url === "/watch-party-api/sessions/production/1/open") {
        return jsonResponse({
          id: 7,
          productionId: 1,
          productionTitle: "Hamilton",
          currentBeat: null,
        });
      }
      if (url === "/watch-party-api/sessions/7/next-candidate") {
        return jsonResponse({
          id: 10,
          sceneNumber: 1,
          sceneTitle: "Act 1",
          beatNumber: 1,
          setLayout: "Bare stage",
          lighting: "Warm light",
          blocking: "Enter stage left",
          content: "Opening beat script",
        });
      }
      if (url === "/chat") {
        return jsonResponse({ response: "That is a wonderful opening.", tokens: 11 });
      }
      if (url === "/watch-party-api/sessions/7/sent") {
        return jsonResponse({
          id: 7,
          productionId: 1,
          productionTitle: "Hamilton",
          currentBeat: {
            sceneNumber: 1,
            beatNumber: 1,
          },
        });
      }
      throw new Error(`Unexpected request: ${url} ${options.method || "GET"}`);
    }));
  });

  test("opens and closes the picker, sends beat one through AIUI chat, then saves it", async () => {
    render(<Chat />);

    const startButton = await screen.findByRole("button", { name: /Start Watch Party/i });
    const cameraIcon = screen.getByAltText("attach photo");
    const attachmentToolbar = cameraIcon.closest(".attachmentBar");
    expect(attachmentToolbar).toContainElement(startButton);
    fireEvent.click(startButton);
    fireEvent.click(await screen.findByRole("button", { name: /Hamilton/i }));

    expect(await screen.findByRole("button", { name: /Next/i })).toBeInTheDocument();
    expect(attachmentToolbar).toContainElement(screen.getByRole("button", { name: "Previous beat" }));
    expect(attachmentToolbar).toContainElement(screen.getByRole("button", { name: "Next beat" }));
    expect(attachmentToolbar).toContainElement(screen.getByRole("button", { name: "Turn off Watch Party" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));

    await screen.findByText(/Theater Ghost: That is a wonderful opening\./);
    const sentPrompt = JSON.parse(
      vi.mocked(fetch).mock.calls.find(([url]) => url === "/chat")[1].body,
    ).message;
    expect(sentPrompt).toContain("Scene 1 · Beat 1");
    expect(sentPrompt.indexOf("Stage notes:")).toBeLessThan(sentPrompt.indexOf("Opening beat script"));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/watch-party-api/sessions/7/sent",
        expect.objectContaining({ method: "POST" }),
      );
    });
    expect(within(attachmentToolbar).getByText(/Scene 1 · Beat 1/)).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Chat message" }), {
      target: { value: "A normal chat message" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send chat" }));
    await screen.findByText(/Theater Ghost: That is a wonderful opening\./, {}, { timeout: 1000 });
    await waitFor(() => {
      const chatRequests = vi.mocked(fetch).mock.calls.filter(([url]) => url === "/chat");
      expect(chatRequests).toHaveLength(2);
      expect(JSON.parse(chatRequests[1][1].body).message).toBe("A normal chat message");
    });

    fireEvent.click(screen.getByRole("button", { name: /Turn off Watch Party/i }));
    expect(screen.queryByRole("button", { name: /Next/i })).not.toBeInTheDocument();
  });
});
