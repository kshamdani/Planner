// On-device AI: the model runs in the browser via WebGPU. No API key, no server.
// Only model files are downloaded (once, then cached); your schedule never leaves the device.
import type { MLCEngineInterface } from "@mlc-ai/web-llm";

const MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC"; // ~700 MB download, cached after first use
const SYSTEM =
  "You are a concise time-management coach. Use only the schedule data provided. " +
  "Never invent tasks. Give numbered, specific suggestions that mention days and times.";

let engine: MLCEngineInterface | null = null;

export const aiSupported = (): boolean => "gpu" in navigator;

export async function runCoach(prompt: string, onProgress: (t: string) => void, onToken: (t: string) => void): Promise<void> {
  if (!engine) {
    const { CreateMLCEngine } = await import("@mlc-ai/web-llm"); // loaded only when the user asks
    engine = await CreateMLCEngine(MODEL, { initProgressCallback: (p) => onProgress(p.text) });
  }
  onProgress("Thinking…");
  const stream = await engine.chat.completions.create({
    stream: true,
    temperature: 0.4,
    max_tokens: 500,
    messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }],
  });
  for await (const chunk of stream) {
    const t = chunk.choices[0]?.delta?.content;
    if (t) onToken(t);
  }
}
