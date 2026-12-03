"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";

type Stats = {
  days: { day: string; visitors: number; views: number }[];
  total_visitors: number; total_views: number;
  pages: { path: string; views: number; visitors: number }[];
  referrers: { referrer: string; visitors: number }[];
  devices: Record<string, number>;
};

const PERIODS = [[7, "7 dias"], [30, "30 dias"], [90, "90 dias"]] as const;
const fmtDay = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });
const pageName = (p: string) =>
  p === "/" ? "Página inicial" : p.replace(/^\/(product|category|colecao|brand)\//, (_, k) => ({ product: "Produto: ", category: "Categoria: ", colecao: "Coleção: ", brand: "Marca: " } as Record<string, string>)[k]).replace(/-/g, " ");

export default function Visitas() {
  const [days, setDays] = useState<number>(30);
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    setS(null); setErr("");
    db().rpc("visit_stats", { p_days: days }).then(({ data, error }) => {
      if (error) setErr(error.message.includes("visit_stats") ? "O contador de visitas ainda não foi ativado no Supabase." : error.message);
      else setS(data as Stats);
    });
  }, [days]);

  const today = s?.days.at(-1);
  const yesterday = s?.days.at(-2);
  const max = Math.max(1, ...(s?.days.map((d) => d.visitors) ?? [1]));
  const devTotal = Object.values(s?.devices ?? {}).reduce((a, b) => a + b, 0) || 1;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-serif text-3xl">Visitas ao site</h1>
        {PERIODS.map(([n, label]) => (
          <button key={n} onClick={() => setDays(n)} className={`rounded-full px-4 py-2 text-sm font-medium ${days === n ? "bg-ink text-ivory" : "border border-line hover:bg-sand"}`}>{label}</button>
        ))}
      </div>

      {err && <p className="card p-6 text-sm text-danger">{err}</p>}
      {!s && !err && <p className="text-muted">A carregar…</p>}
      {s && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Visitantes hoje" value={today?.visitors ?? 0} sub={`ontem: ${yesterday?.visitors ?? 0}`} />
            <Tile label="Páginas vistas hoje" value={today?.views ?? 0} sub={`ontem: ${yesterday?.views ?? 0}`} />
            <Tile label={`Visitantes (${days} dias)`} value={s.total_visitors} sub={`média ${Math.round(s.days.reduce((a, d) => a + d.visitors, 0) / s.days.length)} por dia`} />
            <Tile label={`Páginas vistas (${days} dias)`} value={s.total_views} sub={s.total_visitors ? `${(s.total_views / s.total_visitors).toFixed(1)} por visitante` : ""} />
          </div>

          <div className="card mt-6 p-5">
            <p className="mb-4 text-sm font-semibold">Visitantes por dia</p>
            <div className="flex h-48 items-end gap-[2px]">
              {s.days.map((d) => (
                <div key={d.day} className="group relative flex h-full flex-1 items-end">
                  <div className="w-full rounded-t bg-leather/80 transition group-hover:bg-leather" style={{ height: `${Math.max(d.visitors ? 3 : 0, (d.visitors / max) * 100)}%` }} />
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-xs text-ivory group-hover:block">
                    {fmtDay(d.day)}: {d.visitors} visitantes · {d.views} páginas
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs text-muted"><span>{fmtDay(s.days[0].day)}</span><span>hoje</span></div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <p className="mb-3 text-sm font-semibold">Páginas mais vistas</p>
              {s.pages.length === 0 && <p className="text-sm text-muted">Ainda sem dados.</p>}
              <ul className="divide-y divide-line text-sm">
                {s.pages.map((p) => (
                  <li key={p.path} className="flex items-center gap-3 py-2">
                    <a href={p.path} target="_blank" className="min-w-0 flex-1 truncate first-letter:uppercase hover:underline">{pageName(p.path)}</a>
                    <span className="shrink-0 text-muted">{p.views} vistas · {p.visitors} pessoas</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-6">
              <div className="card p-5">
                <p className="mb-3 text-sm font-semibold">Dispositivo</p>
                {Object.entries(s.devices).map(([k, n]) => (
                  <div key={k} className="mb-2 text-sm">
                    <div className="flex justify-between"><span>{k === "telemovel" ? "📱 Telemóvel" : k === "computador" ? "💻 Computador" : "Outro"}</span><span className="text-muted">{Math.round((n / devTotal) * 100)}%</span></div>
                    <div className="mt-1 h-2 rounded-full bg-sand"><div className="h-2 rounded-full bg-leather" style={{ width: `${(n / devTotal) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
              <div className="card p-5">
                <p className="mb-3 text-sm font-semibold">De onde vêm</p>
                {s.referrers.length === 0 && <p className="text-sm text-muted">Visitas diretas (ainda sem origem registada).</p>}
                <ul className="space-y-1 text-sm">
                  {s.referrers.map((r) => <li key={r.referrer} className="flex justify-between"><span>{r.referrer}</span><span className="text-muted">{r.visitors}</span></li>)}
                </ul>
              </div>
            </div>
          </div>
          <p className="mt-6 text-xs text-muted">Contagem anónima feita pela própria loja. Não inclui as visitas de administradores nem robôs de pesquisa.</p>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-serif text-4xl">{value.toLocaleString("pt-PT")}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}
