import { NextResponse } from "next/server";
import { epicJson, cover, storeUrl } from "@/lib/epic";
export const dynamic = "force-dynamic";
const COUNTRIES = ["US", "IN", "RU", "BY", "CN", "KR", "DE", "AU", "BR", "JP"];
const get = async (c: string): Promise<any[]> =>
  (await epicJson(`https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=${c}&allowCountries=${c}`))
    .data.Catalog.searchStore.elements;
const freeOffer = (e: any, key: string) =>
  e.promotions?.[key]?.flatMap((g: any) => g.promotionalOffers).find((o: any) => o.discountSetting?.discountPercentage === 0);
const shape = (e: any, o: any) => ({ id: e.id, title: e.title, startDate: o.startDate, endDate: o.endDate, image: cover(e), url: storeUrl(e) });

export async function GET() {
  const results = await Promise.allSettled(COUNTRIES.map(get));
  const us = results[0];
  if (us.status === "rejected") return NextResponse.json({ error: String(us.reason) }, { status: 502 });
  const current = us.value.flatMap((e) => { const o = freeOffer(e, "promotionalOffers"); return o ? [shape(e, o)] : []; });
  const upcoming = us.value
    .flatMap((e) => { const o = freeOffer(e, "upcomingPromotionalOffers"); return o ? [{ e, o }] : []; })
    .sort((a, b) => a.o.startDate.localeCompare(b.o.startDate));
  const pick = upcoming.find((u) => /mystery/i.test(u.e.title)) ?? upcoming[0];
  const regions = pick ? COUNTRIES.map((code, i) => {
    const r = results[i];
    const listed = pick.e.countriesBlacklist?.includes(code) ||
      (pick.e.countriesWhitelist?.length && !pick.e.countriesWhitelist.includes(code));
    const status = listed ? "blocked" : r.status === "rejected" ? "unknown"
      : r.value.some((x) => x.id === pick.e.id) ? "available" : "blocked";
    return { code, status };
  }) : [];
  return NextResponse.json({
    current, regions,
    upcoming: pick ? { ...shape(pick.e, pick.o), isMystery: /mystery/i.test(pick.e.title) } : null,
  });
}
