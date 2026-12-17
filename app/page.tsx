"use client";
import { useEffect, useState } from "react";
import seed from "@/data/pastGiveaways.json";

type Past = { title: string; slug?: string; id?: string; dates: string[] };
const norm = (s: string) => s.toLowerCase()
  .replace(/(game of the year|goty|definitive|standard|ultimate)( edition)?/g, "").replace(/[^a-z0-9]/g, "");
const month = (d: string) => new Date(d.slice(0, 7) + "-15").toLocaleDateString("en-US", { month: "short", year: "numeric" });

export default function Home() {
  const [slot, setSlot] = useState<any>(null);
  const [cat, setCat] = useState<any>(null);
  const [past, setPast] = useState<Past[]>(seed);
  const [f, setF] = useState({ keywords: "", type: "all", sortBy: "releaseDate", sortDir: "DESC", country: "US", tag: "", year: "", start: 0 });
  const [tier, setTier] = useState("");
  const [newOnly, setNewOnly] = useState(false);
  const [sale, setSale] = useState("");
  const [now, setNow] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    try { const s = localStorage.getItem("past"); if (s) setPast(JSON.parse(s)); } catch {}
    fetch("/api/mystery-slot").then((r) => r.json()).then(setSlot).catch(() => setSlot({ error: "Request failed" }));
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(() => {
      const { year, ...rest } = f;
      const q = new URLSearchParams(Object.entries(rest).map(([k, v]) => [k, String(v)]));
      if (year) q.set("releaseDate", `[${year}-01-01T00:00:00.000Z,${year}-12-31T23:59:59.000Z]`);
      setCat(null);
      fetch(`/api/catalog?${q}`, { signal: ctl.signal }).then((r) => r.json()).then(setCat)
        .catch((e) => { if (e.name !== "AbortError") setCat({ items: [], total: 0, fallback: String(e) }); });
    }, 350);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [f]);

  const set = (patch: Partial<typeof f>) => setF((v) => ({ ...v, start: 0, ...patch }));
  const find = (g: any) => past.find((p) => p.id === g.id || norm(p.title) === norm(g.title));
  const save = (list: Past[]) => {
    setPast(list);
    try { localStorage.setItem("past", JSON.stringify(list)); } catch {}
  };
  const importDraft = () => {
    try {
      const list = JSON.parse(draft!);
      if (!Array.isArray(list) || !list.every((p) => typeof p.title === "string" && Array.isArray(p.dates) && p.dates.length)) throw 0;
      save(list); setDraft(null); setMsg("");
    } catch { setMsg('Each entry needs a "title" and a non-empty "dates" array, such as ["2024-05"].'); }
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(past, null, 2)], { type: "application/json" }));
    a.download = "pastGiveaways.json"; a.click(); URL.revokeObjectURL(a.href);
  };
  const addCurrent = (g: any) => {
    const date = g.startDate.slice(0, 10), old = find(g);
    save(old ? past.map((p) => p === old ? { ...p, dates: [...p.dates, date] } : p)
      : [...past, { title: g.title, id: g.id, slug: norm(g.title), dates: [date] }]);
  };

  const up = slot?.upcoming;
  const left = up && now ? Math.max(0, Date.parse(up.startDate) - now) / 1000 : 0;
  const clock = [["days", left / 86400], ["hours", (left / 3600) % 24], ["min", (left / 60) % 60], ["sec", left % 60]] as const;
  const items = (cat?.items ?? []).filter((g: any) => (!tier || g.tier === tier) && (!newOnly || !find(g)) && (!sale || String(g.isOnSale) === sale));
  const select = (key: "type" | "sortBy" | "sortDir" | "country", opts: string[][]) => (
    <select aria-label={key} className="ctl" value={f[key]} onChange={(e) => set({ [key]: e.target.value })}>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <main className="mx-auto max-w-6xl p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold sm:text-5xl">Epic Mystery Game Hunter</h1>
        <button className="ctl" onClick={() => { setMsg(""); setDraft(JSON.stringify(past, null, 2)); }}>Manage past freebies JSON</button>
      </header>

      <section className="my-6 grid gap-6 rounded-2xl border-2 border-gold p-5 md:grid-cols-2">
        {!slot ? <p>Checking the mystery slot…</p> : slot.error ? <p>Couldn’t reach Epic: {slot.error}. Reload to try again.</p> : <>
          <div>
            {up?.image ? <img src={up.image} alt="" className="w-full rounded-lg" /> : <div className="grid aspect-video place-items-center rounded-lg bg-panel text-8xl text-gold">?</div>}
          </div>
          <div>
            {up ? <>
              <h2 className="text-2xl font-bold">{up.title}</h2>
              {!up.isMystery && <p className="text-mist">No mystery placeholder right now. Showing the next free game.</p>}
              <div className="my-3 flex gap-5 tabular-nums">
                {clock.map(([l, v]) => <div key={l}><b className="text-4xl text-gold">{String(Math.floor(v)).padStart(2, "0")}</b><div className="text-mist text-sm">{l}</div></div>)}
              </div>
              <p>Unlocks {new Date(up.startDate).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}</p>
              <p className="break-all text-xs text-mist">Offer ID {up.id}</p>
              <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                {slot.regions.map((r: any) => <li key={r.code} className={`rounded px-2 py-1 ${r.status === "blocked" ? "bg-red-600" : r.status === "available" ? "bg-emerald-700" : "bg-panel"}`}>{r.code}: {r.status === "blocked" ? "Region-Blocked" : r.status}</li>)}
              </ul>
              <p className="mt-2 text-xs text-mist">This reflects the placeholder listing. The revealed game may have different regional limits.</p>
            </> : <p>Epic hasn’t listed an upcoming free game.</p>}
            {slot.current.map((g: any) => (
              <p key={g.id} className="mt-3">Free now: <a className="underline" href={g.url} target="_blank" rel="noreferrer">{g.title}</a>
                {!find(g)?.dates.some((d) => d.slice(0, 7) === g.startDate.slice(0, 7)) &&
                  <button className="ctl ml-2" onClick={() => addCurrent(g)}>Save to past freebies</button>}
              </p>
            ))}
          </div>
        </>}
      </section>

      <div className="flex flex-wrap gap-2">
        <input className="ctl" placeholder="Search titles" value={f.keywords} onChange={(e) => set({ keywords: e.target.value })} />
        {select("type", [["all","Games and bundles"],["base","Base games"],["bundles","Bundles"],["editions","Editions"],["addons","Add-ons"]])}
        {select("sortBy", [["releaseDate","Release date"],["title","Title"],["currentPrice","Price"],["effectiveDate","Store date"]])}
        {select("sortDir", [["DESC","Descending"],["ASC","Ascending"]])}
        {select("country", ["US","IN","DE","AU","BR","JP","KR"].map((c) => [c, c]))}
        <input className="ctl w-28" placeholder="Tag ID" value={f.tag} onChange={(e) => set({ tag: e.target.value })} />
        <input className="ctl w-32" placeholder="Release year" value={f.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
        <select aria-label="Tier" className="ctl" value={tier} onChange={(e) => setTier(e.target.value)}>
          <option value="">All tiers</option><option>AAA</option><option>AA</option><option>Indie</option>
        </select>
        <select aria-label="Sale" className="ctl" value={sale} onChange={(e) => setSale(e.target.value)}><option value="">Sale and full price</option><option value="true">On sale</option><option value="false">Not on sale</option></select>
        <label className="ctl"><input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} /> Never free before</label>
      </div>

      {cat?.fallback && <p role="alert" className="mt-4 rounded bg-gold p-3 text-ink">Showing sample data, not real listings, because the Epic catalog request failed ({cat.fallback}).</p>}
      {!cat ? <p className="mt-6">Loading catalog…</p> : !items.length && <p className="mt-6">No games match. Clear a filter or try another page.</p>}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((g: any) => { const p = find(g); return (
          <li key={g.id} className="rounded-xl bg-panel">
            {g.image && <img src={g.image} alt="" loading="lazy" className="aspect-video w-full rounded-t-xl object-cover" />}
            <div className="space-y-2 p-3">
              <a href={g.url} target="_blank" rel="noreferrer" className="font-bold hover:underline">{g.title}</a>
              <p className="text-sm text-mist">{g.publisher}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <span tabIndex={0} className="group relative rounded bg-gold px-2 py-1 text-ink">{g.tier}
                  <span role="tooltip" className="absolute bottom-full left-0 z-10 mb-1 hidden w-48 rounded bg-white p-2 text-ink shadow group-hover:block group-focus:block">{g.reason}</span>
                </span>
                <span className="rounded border border-white/30 px-2 py-1">{p ? `REPEAT (Last free: ${month([...p.dates].sort().at(-1)!)})` : "NEW"}</span>
              </div>
              <p className="text-sm">{g.isFreeToPlay ? "Free" : g.isOnSale ? <><s className="text-mist">{g.was}</s> {g.now} <b className="text-emerald-400">-{g.discountPercent}%</b></> : g.now}</p>
            </div>
          </li>
        ); })}
      </ul>

      {cat && !cat.fallback && <nav className="mt-6 flex items-center gap-3">
        <button className="ctl disabled:opacity-40" disabled={!f.start} onClick={() => setF({ ...f, start: f.start - 40 })}>Previous</button>
        <button className="ctl disabled:opacity-40" disabled={f.start + 40 >= cat.total} onClick={() => setF({ ...f, start: f.start + 40 })}>Next</button>
        <span className="text-mist text-sm">{cat.total} results</span>
      </nav>}

      {draft !== null && <div role="dialog" aria-modal="true" aria-label="Past freebies JSON" className="fixed inset-0 z-20 grid place-items-center bg-black/70 p-4">
        <div className="w-full max-w-2xl rounded-xl bg-ink p-4">
          <textarea className="ctl h-80 w-full font-mono" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <p role="status" className="text-gold">{msg}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="ctl" onClick={importDraft}>Save changes</button>
            <button className="ctl" onClick={download}>Export saved JSON</button>
            <button className="ctl" onClick={() => setDraft(JSON.stringify(seed, null, 2))}>Load starter list</button>
            <button className="ctl" onClick={() => setDraft(null)}>Close</button>
          </div>
        </div>
      </div>}
    </main>
  );
}
