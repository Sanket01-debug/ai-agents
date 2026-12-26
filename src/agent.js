import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { getMenu } from "./menu.js";

dotenv.config({ quiet: true });
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY in .env or your shell before running agent.js.");
  process.exit(1);
}

const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    retryOptions: { attempts: 4, initialDelay: 2, maxDelay: 8 },
  },
});

const question =
  process.argv[2] ?? "What is the cost of Paneer Roll at DesiBites?";

const systemInstruction = `You are a friendly assistant for DesiBites Restaurant.
Use getMenu for menu and price questions. Reuse the menu once retrieved.
Convert pricePaise to rupees by dividing by 100.
For availability questions, look up the menu item ID first, then call getStock.
A menu listing alone never confirms availability. Use only tool data for menu
details, prices and stock. If data is missing or a tool fails, say you cannot
confirm that information. Do not guess or repeat failed calls.`;

const tools = [{
  functionDeclarations: [
    {
      name: "getMenu",
      description: "Get menu item IDs, names and prices in paise.",
      parameters: { type: Type.OBJECT, properties: {} },
    },
    {
      name: "getStock",
      description: "Check current availability using an ID returned by getMenu.",
      parameters: {
        type: Type.OBJECT,
        properties: { itemId: { type: Type.STRING } },
        required: ["itemId"],
      },
    },
  ],
}];

async function runAgent() {
  const contents = [{ role: "user", parts: [{ text: question }] }];
  let menu;

  async function runTool({ name, args }) {
    if (name === "getMenu") {
      menu ??= await getMenu();
      return { menu };
    }
    if (name === "getStock") {
      const itemId = args?.itemId;
      if (!menu?.some((item) => item.id === itemId)) {
        return { error: "Use a valid item ID from getMenu first." };
      }
      try {    
        // Load inventory only when needed so menu queries work without it.
        const { getStock } = await import("./stock.js");
        return { itemId, stock: (await getStock(itemId)) ?? null };
      } catch (error) {
        console.warn("Stock lookup failed:", error.code ?? "unavailable");
        return { itemId, error: "Stock cannot be verified right now." };
      }
    }
    throw new Error(`Unknown tool: ${name}`);
  }

  for (let turn = 1; turn <= 5; turn++) {
    console.log(`Gemini call #${turn}...`);
    const response = await ai.models.generateContent({
      model,
      contents,
      config: turn === 5 ? { systemInstruction } : { systemInstruction, tools },
    });

    const calls = response.functionCalls ?? [];
    if (!calls.length) {
      if (!response.text?.trim()) throw new Error("Gemini returned no text.");
      return response.text;
    }

    // Preserve Gemini's complete turn, including any thought signatures.
    contents.push(response.candidates[0].content);
    const parts = [];
    for (const call of calls) {
      console.log("Calling tool:", call.name);
      const result = await runTool(call);
      parts.push({
        functionResponse: { name: call.name, id: call.id, response: result },
      });
    }
    contents.push({ role: "user", parts });
  }
  throw new Error("Gemini reached the tool call limit.");
}

try {
  console.log("\nFinal response:", await runAgent());
} catch (error) {
  console.error("Could not answer:", String(error.message).replaceAll(apiKey, "[redacted]"));
  process.exitCode = 1;
}
