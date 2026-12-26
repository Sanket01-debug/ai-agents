export async function getStock(itemId) {
  console.log("Fetching the stock for item:", itemId);

  const res = await fetch("http://127.0.0.1:3001/stock.json");
  const stock = await res.json();
  return stock[itemId];
}