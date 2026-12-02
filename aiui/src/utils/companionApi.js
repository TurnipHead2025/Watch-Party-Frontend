// Sends requests to WPAserver (Ghost's backend) for sign-in, chat, history, and speech.

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

export function companionFetch(path, options) {
  return fetch(`${API_BASE_URL}${path}`, options);
}
