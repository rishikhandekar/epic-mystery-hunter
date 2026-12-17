const cache = new Map<string, { at: number; data: any }>();
export const HEADERS = {
  "Content-Type": "application/json",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36",
  Origin: "https://store.epicgames.com",
  Referer: "https://store.epicgames.com/",
};
/** Cached fetch with backoff on 429/5xx. Failures are never cached. */
export async function epicJson(url: string, init: RequestInit = {}, ttl = 300_000) {
  const key = url + (init.body ?? "");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.data;
  for (let i = 0; ; i++) {
    const res = await fetch(url, { ...init, headers: HEADERS, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (res.ok) {
      const data = await res.json();
      if (!data?.data) throw new Error("Epic returned no data");
      if (cache.size > 200) cache.clear();
      cache.set(key, { at: Date.now(), data });
      return data;
    }
    if (i >= 2 || (res.status !== 429 && res.status < 500)) throw new Error(`Epic responded ${res.status}`);
    await new Promise((r) => setTimeout(r, 800 * 2 ** i));
  }
}
export const storeUrl = (e: any) => {
  const slug = e.catalogNs?.mappings?.[0]?.pageSlug || e.offerMappings?.[0]?.pageSlug || e.productSlug || e.urlSlug;
  return `https://store.epicgames.com/en-US/p/${String(slug).replace(/\/home$/, "")}`;
};
export const cover = (e: any): string | null =>
  (["OfferImageWide", "DieselStoreFrontWide", "Thumbnail"]
    .map((t) => e.keyImages?.find((k: any) => k.type === t)?.url)
    .find(Boolean) ?? e.keyImages?.[0]?.url) || null;
