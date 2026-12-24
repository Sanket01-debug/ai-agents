# Namaste Eats AI Agent

A Node.js command-line assistant that uses Gemini to answer questions about
the Namaste Eats menu and prices.

## Getting started

1. Run `npm ci` from the project root.
2. Set `GEMINI_API_KEY` in `.env` using `.env.example` as a guide.
3. Run the agent with the default question or pass your own in quotes.

```powershell
node src/ask.js
node src/ask.js "How much is a masala dosa?"
```

The default question asks how much a Paneer Roll costs. The current menu
lists it at ₹220.

## How it works

1. `src/ask.js` sends the question and the `getMenu` tool definition to Gemini.
2. Gemini either answers directly or requests the menu.
3. When requested, `src/menu.js` fetches the menu from
   `http://127.0.0.1:3000/menu.json`. If the connection is refused, it reads
   `public/menu.json` so you can run the agent without a local server.
4. The agent sends the menu back to Gemini and prints the final answer.

Menu prices are stored in paise. For example, `"pricePaise": 8000` means ₹80.

## Configuration

Set `GEMINI_MODEL` in `.env` to override the default model, `gemini-3.8-flash`.
Keep your API key private. Each live request uses Gemini API quota.
