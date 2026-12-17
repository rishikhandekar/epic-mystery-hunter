export const AAA_PUBLISHERS = ["Ubisoft","Electronic Arts","Rockstar","2K","Take-Two","PlayStation","Sony Interactive","Xbox Game Studios","Bethesda","Warner Bros","WB Games","Square Enix","Capcom","Bandai Namco","Sega","CD Projekt","Activision","Blizzard","Konami","Epic Games"];
export const AA_PUBLISHERS = ["Focus Entertainment","Focus Home","Deep Silver","PLAION","THQ Nordic","505 Games","Paradox","Gearbox","Private Division","Annapurna","Devolver","Saber","Rebellion","Team17","Remedy"];
export type Tier = "AAA" | "AA" | "Indie";

const match = (list: string[], names: string) =>
  list.find((n) => new RegExp(`\\b${n}\\b`, "i").test(names));

export function classify(e: any, usd: boolean): { tier: Tier; reason: string } {
  const names = `${e.publisherDisplayName ?? ""} | ${e.seller?.name ?? ""}`;
  const price: number | null = usd ? e.price?.totalPrice?.originalPrice ?? null : null;
  const indie = e.tags?.some((t: any) => t.name?.toLowerCase() === "indie");
  const big = match(AAA_PUBLISHERS, names);
  if (big) return { tier: "AAA", reason: `Major publisher: ${big}` };
  const mid = match(AA_PUBLISHERS, names);
  if (mid) return { tier: "AA", reason: `Mid-tier publisher: ${mid}` };
  if (indie) return { tier: "Indie", reason: "Epic tags it as Indie" };
  if (price !== null && price >= 4999) return { tier: "AAA", reason: "Base price is $49.99 or more, no Indie tag" };
  if (price !== null && price >= 2499) return { tier: "AA", reason: "Base price is $24.99 to $49.98" };
  return { tier: "Indie", reason: price === null ? "No publisher match; USD price rules not applied" : "No publisher match and base price under $24.99" };
}
