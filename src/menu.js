import { readFile } from "node:fs/promises";

export async function getMenu() {
  console.log("Fetching menu items...");

  let res;
  try {
    res = await fetch("http://127.0.0.1:3000/menu.json");
  } catch (error) {
    if (error.cause?.code !== "ECONNREFUSED") throw error;
    console.log("Menu server offline. Reading public/menu.json.");
    const file = new URL("../public/menu.json", import.meta.url);
    return JSON.parse(await readFile(file, "utf8"));
  }
  if (!res.ok) throw new Error(`Menu server returned HTTP ${res.status}`);
  return res.json();
}
