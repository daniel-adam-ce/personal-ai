import express from "express";
import cors from "cors";
import "dotenv/config";
import { askOllama } from "./ollama-agent.js";

const app = express();
app.use(cors());
app.use(express.json());
// In-memory conversation storage
const conversations: Record<string, { role: "user" | "ai"; text: string }[]> = {};

app.post("/api/ask", async (req, res) => {
  const { question, sessionId } = req.body;
  if (!question || !sessionId)
    return res.status(400).json({ error: "Missing question or sessionId" });

  if (!conversations[sessionId]) conversations[sessionId] = [];

  // Add user message to context
  conversations[sessionId].push({ role: "user", text: question });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const sendChunk = (text: string) => res.write(`data: ${JSON.stringify({ text })}\n\n`);

  try {
    const stream = await askOllama(question, conversations[sessionId]);
    let aiBuffer = "";

    stream.on("data", (chunk: Buffer) => {
      const lines = chunk.toString().split("\n").filter(Boolean);
      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          if (data.response) {
            aiBuffer += data.response;
            sendChunk(data.response);
          }
        } catch {}
      }
    });

    stream.on("end", () => {
      conversations[sessionId].push({ role: "ai", text: aiBuffer });
      res.write("data: [DONE]\n\n");
      res.end();
    });
  } catch (err: any) {
    console.error(err)
    console.error("Chat failed:", err.message);
    sendChunk("Something went wrong.");
    res.write("data: [DONE]\n\n");
    res.end();
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`🚀 Backend running on port ${PORT}`));
