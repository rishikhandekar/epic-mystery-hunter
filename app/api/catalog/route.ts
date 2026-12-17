import { NextRequest, NextResponse } from "next/server";
import { epicJson, cover, storeUrl } from "@/lib/epic";
import { classify } from "@/lib/tierClassifier";

const QUERY = `query searchStoreQuery($allowCountries:String,$category:String,$count:Int,$country:String!,$keywords:String,$locale:String,$sortBy:String,$sortDir:String,$start:Int,$tag:String,$releaseDate:String,$withPrice:Boolean=false,$withPromotions:Boolean=false){
Catalog{searchStore(allowCountries:$allowCountries,category:$category,count:$count,country:$country,keywords:$keywords,locale:$locale,sortBy:$sortBy,sortDir:$sortDir,start:$start,tag:$tag,releaseDate:$releaseDate){
elements{id namespace title description offerType effectiveDate releaseDate urlSlug productSlug seller{name} developerDisplayName publisherDisplayName countriesBlacklist countriesWhitelist categories{path} tags{id name} keyImages{type url} catalogNs{mappings(pageType:"productHome"){pageSlug pageType}}
price(country:$country)@include(if:$withPrice){totalPrice{originalPrice discountPrice discount currencyCode fmtPrice(locale:$locale){originalPrice discountPrice}}}
promotions(category:$category)@include(if:$withPromotions){promotionalOffers{promotionalOffers{startDate endDate}}}}
paging{count total}}}}`;

const TYPES: Record<string, string> = {
  all: "games/edition/base|bundles/games", base: "games/edition/base",
  bundles: "bundles/games", editions: "games/edition", addons: "addons",
};

const MOCK = [
  ["Sample: Starfall Odyssey", "Ubisoft", 5999, 2999, []],
  ["Sample: Iron Harbor", "Focus Entertainment", 3999, 3999, []],
  ["Sample: Moss & Lantern", "Tiny Owl Studio", 1499, 749, ["Indie"]],
].map(([title, pub, was, now, tags]: any, i) => ({
  id: `mock-${i}`, title, publisherDisplayName: pub, seller: { name: pub }, urlSlug: "", keyImages: [],
  tags: tags.map((name: string) => ({ name })),
  price: { totalPrice: { originalPrice: was, discountPrice: now, fmtPrice: { originalPrice: `$${was / 100}`, discountPrice: `$${now / 100}` } } },
}));

const shape = (e: any, country: string, mock: boolean) => {
  const p = e.price?.totalPrice;
  const original = p?.originalPrice ?? null;
  const percent = original > 0 ? Math.round((1 - p.discountPrice / original) * 100) : 0;
  return {
    id: e.id, title: e.title, image: cover(e),
    publisher: e.publisherDisplayName || e.seller?.name || "Unknown",
    isOnSale: percent > 0, discountPercent: percent, isFreeToPlay: original === 0,
    was: p?.fmtPrice?.originalPrice ?? "", now: p?.fmtPrice?.discountPrice ?? "Price unavailable",
    url: mock ? "https://store.epicgames.com/en-US/" : storeUrl(e),
    ...classify(e, country === "US"),
  };
};

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const country = /^[A-Z]{2}$/.test(q.get("country") ?? "") ? q.get("country")! : "US";
  const variables = {
    allowCountries: country, country, locale: "en-US",
    category: TYPES[q.get("type") ?? "all"] ?? TYPES.all,
    count: 40, start: Math.max(0, Number(q.get("start")) || 0),
    sortBy: q.get("sortBy") || "releaseDate", sortDir: q.get("sortDir") === "ASC" ? "ASC" : "DESC",
    keywords: q.get("keywords") || undefined, tag: q.get("tag") || undefined,
    releaseDate: q.get("releaseDate") || undefined, withPrice: true, withPromotions: true,
  };
  try {
    const json = await epicJson("https://graphql.epicgames.com/graphql", { method: "POST", body: JSON.stringify({ query: QUERY, variables }) });
    const s = json.data.Catalog.searchStore;
    return NextResponse.json({ items: s.elements.map((e: any) => shape(e, country, false)), total: s.paging.total, fallback: null });
  } catch (err) {
    return NextResponse.json({ items: MOCK.map((e) => shape(e, "US", true)), total: MOCK.length, fallback: String(err) });
  }
}
