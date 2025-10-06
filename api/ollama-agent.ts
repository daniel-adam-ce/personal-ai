import axios from "axios";
import { tavily } from '@tavily/core';

const OLLAMA_API = process.env.OLLAMA_API!;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY!;
const OLLAMA_MODEL = process.env.OLLAMA_MODEL!;

const client = tavily({ apiKey: TAVILY_API_KEY });
// Build prompt from context and optional web results
function buildPrompt(
  context: { role: "user" | "ai"; text: string }[],
  webData?: string
) {
  let prompt = "You are a helpful AI assistant.\n\n";

  context.forEach((m) => {
    prompt += m.role === "user" ? `User: ${m.text}\n` : `AI: ${m.text}\n`;
  });

  if (webData) {
    prompt += `\nHere is live information from the web:\n${webData}\n\nUse it to answer naturally.`;
  } else {
    prompt += "\nAnswer based on the conversation context.";
  }

  prompt += "\nAI:";
  return prompt;
}

// Main agent function with streaming support
export async function askOllama(
  question: string,
  context: { role: "user" | "ai"; text: string }[]
) {
  // First, try live web search
  const webResults = await client.search(question);
  const webData = webResults.results
      .map(result => result.content)
      .join('\n');
  console.log(webResults)
  const prompt = buildPrompt(context, webData || undefined);

  // Stream response from Ollama
  const responseStream = await axios.post(
    OLLAMA_API,
    { model: OLLAMA_MODEL, prompt, stream: true },
    { responseType: "stream" }
  );

  return responseStream.data;
}
