import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { getMenu } from "./menu.js";

dotenv.config({ quiet: true });
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY in .env or your shell before running ask.js.");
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
  process.argv[2] ?? "What is the cost of Paneer Roll at Namaste Eats?";

const menuTool = {
  name: "getMenu",
  description: "Get current menu items and prices in paise for Namaste Eats.",
  parameters: { type: Type.OBJECT, properties: {} },
};

const config = {
  systemInstruction:
    "Answer questions about Namaste Eats Restaurant. Use getMenu for menu and price questions. Convert pricePaise to rupees by dividing by 100.",
};

async function ask() {
  const contents = [{ role: "user", parts: [{ text: question }] }];
  const first = await ai.models.generateContent({
    model,
    contents,
    config: {
      ...config,
      tools: [{ functionDeclarations: [menuTool] }],
    },
  });
  console.log("First Gemini call successful.");

  const calls = first.functionCalls ?? [];
  if (!calls.length) {
    console.log("No tool call required.");
    return first.text;
  }
  if (calls.some((call) => call.name !== "getMenu")) {
    throw new Error("Unexpected tool call");
  }

  const menu = await getMenu();
  // Keep Gemini's full turn, including any thought signatures.
  contents.push(first.candidates[0].content);
  contents.push({
    role: "user",
    parts: calls.map(({ name, id }) => ({
      functionResponse: { name, id, response: { menu } },
    })),
  });

  console.log("Sending menu to Gemini for the second call...");
  const final = await ai.models.generateContent({ model, contents, config });
  return final.text;
}

try{
  const answer = await ask();
  if (!answer) throw new Error("Gemini returned no text.");
  console.log("Final response:", answer);
} catch (error) {
  if (error.status === 503) {
    console.error(`${model} is still unavailable (503). Try again later or change GEMINI_MODEL in .env.`);
  } else {
    console.error("Could not answer:", error.message.replaceAll(apiKey, "[redacted]"));
  }
  process.exitCode = 1;
}
