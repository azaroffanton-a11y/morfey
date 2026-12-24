// The models the running service calls, named once. Callers take their model from here
// and the VM's catalog check (`PROXYAPI_MODELS`) is derived from the same entries, so a
// changed model cannot pass the deploy check unverified.
export const PRODUCTION_MODELS = {
  // The author of the tale.
  story: "anthropic/claude-sonnet-5-5",
  // Consent to the tale and the spoken lead-in.
  intent: "openai/gpt-5.6-terra",
  // Which real-life facts the author is given.
  facts: "openai/gpt-5.6-terra",
  // The parent chat.
  parent: "google/gemini-3.1-flash-lite",
  // What is remembered from a talk.
  memory: "google/gemini-3.8-flash",
  // The tale's description and sound score.
  metadata: "google/gemini-3.1-flash-lite",
} as const;
