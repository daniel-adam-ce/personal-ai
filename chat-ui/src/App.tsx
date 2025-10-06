import { useState, useRef } from "react";

interface Message {
  role: "user" | "ai";
  text: string;
}

function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const aiBuffer = useRef("");
  const sessionId = useRef(Math.random().toString(36).substring(2, 15));

  const sendMessage = async () => {
    if (!input.trim()) return;

    // Add user message
    const newMessages = [...messages, { role: "user", text: input } as Message];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    aiBuffer.current = "";

    // Stream response using EventSource
    const res = await fetch("http://localhost:3001/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: input, sessionId: sessionId.current }),
    });

    const reader = res.body?.getReader();
    if (!reader) return;

    setMessages((prev) => [...prev, { role: "ai", text: "" }]);
    const decoder = new TextDecoder();
    let done = false;

    while (!done) {
      const { value, done: readerDone } = await reader.read();
      if (readerDone) break;
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n").filter(Boolean);

      for (const line of lines) {
        if (line === "data: [DONE]") {
          done = true;
          break;
        }
        if (line.startsWith("data:")) {
          try {
            const { text } = JSON.parse(line.replace("data: ", ""));
            aiBuffer.current += text;
            setMessages((prev) =>
              prev.map((m, i) =>
                i === prev.length - 1 ? { ...m, text: aiBuffer.current } : m
              )
            );
          } catch {}
        }
      }
    }

    setLoading(false);
  };

  return (
    <div className="flex flex-col items-center h-screen w-screen bg-gray-900 p-4">
      <div className="w-full max-w-2xl bg-gray-800 rounded-2xl shadow-md p-4 overflow-y-auto h-[80vh]">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`my-2 ${m.role === "user" ? "text-right" : "text-left"}`}
          >
            <pre
              className={`inline-block p-3 text-wrap rounded-2xl ${
                m.role === "user" ? "bg-blue-500 text-white" : "bg-gray-600"
              }`}
            >
              {m.text}
            </pre>
          </div>
        ))}
        {loading && <p className="text-gray-500 italic">Thinking...</p>}
      </div>

      <div className="flex w-full max-w-2xl mt-4 rounded-l-xl bg-gray-800">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          className="flex-grow p-3 border rounded-l-xl outline-none"
          placeholder="Ask me anything..."
        />
        <button
          onClick={sendMessage}
          className="bg-blue-600 text-white px-4 rounded-r-xl"
        >
          Send
        </button>
      </div>
    </div>
  );
}

export default App;
