const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:8000"; // overridden by Modal endpoint at build time

export async function calculateHousehold(payload) {
  const res = await fetch(`${API_URL}/calculate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res.json();
}

export async function loadMicrosim(year) {
  const res = await fetch(`./data/microsim_${year}.json`);
  if (!res.ok) throw new Error(`microsim_${year}.json not found`);
  return res.json();
}

export async function loadMicrosimIndex() {
  const res = await fetch(`./data/microsim_index.json`);
  if (!res.ok) throw new Error("microsim_index.json not found");
  return res.json();
}

let _countiesCache = null;
export async function loadCounties() {
  if (_countiesCache) return _countiesCache;
  const res = await fetch(`./data/counties.json`);
  if (!res.ok) throw new Error("counties.json not found");
  _countiesCache = await res.json();
  return _countiesCache;
}
