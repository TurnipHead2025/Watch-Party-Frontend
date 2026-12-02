// Turns saved chat history into messages, and finds a reply that finished after a refresh.

export function normalizeHistory(entries) {
  if (!Array.isArray(entries)) {
    throw new Error("Chat history response was not a list");
  }

  return entries.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];

    const userText = entry.user ?? entry.Sheri ?? entry.sheri;
    const assistantText = entry.assistant ?? entry.Ghost ?? entry.ghost;

    return [
      ...(typeof userText === "string" ? [{ sender: "Human", text: userText }] : []),
      ...(typeof assistantText === "string" ? [{ sender: "Theater Ghost", text: assistantText }] : []),
    ];
  });
}

export function findCompletedPendingTurn(entries, pending) {
  if (!Array.isArray(entries) || !pending || typeof pending.message !== "string") {
    return null;
  }

  const startIndex = Number.isInteger(pending.historyLength) ? pending.historyLength : entries.length;
  return entries.slice(startIndex).find((entry) => {
    const userText = entry?.user ?? entry?.Sheri ?? entry?.sheri;
    const assistantText = entry?.assistant ?? entry?.Ghost ?? entry?.ghost;
    return userText === pending.message
      && typeof assistantText === "string"
      && assistantText.trim().length > 0;
  }) ?? null;
}
