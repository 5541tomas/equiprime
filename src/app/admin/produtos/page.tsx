"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/supabase";
import { refreshStore } from "@/lib/refreshStore";
import { euro } from "@/lib/format";
import { normalize } from "@/lib/search";
import type { Category, Product } from "@/lib/types";

type Row = Product & {
  active: boolean;
  brands: { id: number; title: string } | null;
  variants: { id: number; stock: number | null; sku: string | null; active: boolean }[];
  product_categories: { category_id: number }[];
};

type Filters = {
  q: string; show: "todos" | "ativos" | "inativos"; brand: string; cat: string;
  stock: "" | "esgotado" | "baixo" | "com" | "sem-controlo"; extra: "" | "promo" | "destaque" | "novidade" | "sem-foto" | "sem-categoria";
  min: string; max: string; sort: "nome" | "recentes" | "preco-asc" | "preco-desc" | "stock-asc";
};
const EMPTY: Filters = { q: "", show: "todos", brand: "", cat: "", stock: "", extra: "", min: "", max: "", sort: "nome" };
const KEY = "equiprime-admin-produtos";

/** Stock total do produto: null = sem controlo de stock (alguma variante sem quantidade). */
const stockOf = (r: Row) => {
  const vs = r.variants.filter((v) => v.active);
  if (!vs.length || vs.some((v) => v.stock == null)) return null;
  return vs.reduce((s, v) => s + (v.stock ?? 0), 0);
};
const priceOf = (r: Row) => Number(r.price_promo ?? r.price);

export default function AdminProducts() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [f, setF] = useState<Filters>(EMPTY);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    try { const s = sessionStorage.getItem(KEY); if (s) setF({ ...EMPTY, ...JSON.parse(s) }); } catch {}
    const sb = db();
    Promise.all([
      sb.from("products").select("id,slug,title,price,price_promo,images,active,featured,is_new,created_at,brands(id,title),variants(id,stock,sku,active),product_categories(category_id)").order("title"),
      sb.from("categories").select("id,parent_id,title,slug,position").order("position").order("title"),
    ]).then(([p, c]) => { setRows((p.data ?? []) as unknown as Row[]); setCats((c.data ?? []) as Category[]); });
  }, []);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(f)); } catch {} }, [f]);

  const brands = useMemo(() => {
    const m = new Map<number, { title: string; n: number }>();
    for (const r of rows ?? []) if (r.brands) m.set(r.brands.id, { title: r.brands.title, n: (m.get(r.brands.id)?.n ?? 0) + 1 });
    return [...m].sort((a, b) => a[1].title.localeCompare(b[1].title));
  }, [rows]);

  // categoria escolhida inclui as subcategorias
  const catIds = useMemo(() => {
    if (!f.cat) return null;
    const out = [Number(f.cat)];
    for (let i = 0; i < out.length; i++) for (const c of cats) if (c.parent_id === out[i]) out.push(c.id);
    return new Set(out);
  }, [f.cat, cats]);
  const roots = cats.filter((c) => !c.parent_id);

  const list = useMemo(() => {
    const toks = normalize(f.q).split(" ").filter(Boolean);
    const min = f.min ? Number(f.min.replace(",", ".")) : null;
    const max = f.max ? Number(f.max.replace(",", ".")) : null;
    const out = (rows ?? []).filter((r) => {
      if (f.show !== "todos" && (f.show === "ativos") !== r.active) return false;
      if (f.brand && String(r.brands?.id ?? "") !== f.brand) return false;
      if (catIds && !r.product_categories.some((pc) => catIds.has(pc.category_id))) return false;
      const st = stockOf(r);
      if (f.stock === "esgotado" && st !== 0) return false;
      if (f.stock === "baixo" && !(st != null && st > 0 && st <= 3)) return false;
      if (f.stock === "com" && !(st != null && st > 0)) return false;
      if (f.stock === "sem-controlo" && st !== null) return false;
      if (f.extra === "promo" && !(r.price_promo != null && Number(r.price_promo) < Number(r.price))) return false;
      if (f.extra === "destaque" && !r.featured) return false;
      if (f.extra === "novidade" && !r.is_new) return false;
      if (f.extra === "sem-foto" && r.images?.length) return false;
      if (f.extra === "sem-categoria" && r.product_categories.length) return false;
      if (min != null && priceOf(r) < min) return false;
      if (max != null && priceOf(r) > max) return false;
      if (toks.length) {
        const hay = normalize([r.title, r.brands?.title, r.slug, String(r.id), ...r.variants.map((v) => v.sku ?? "")].join(" "));
        if (!toks.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    const by: Record<Filters["sort"], (a: Row, b: Row) => number> = {
      nome: (a, b) => a.title.localeCompare(b.title),
      recentes: (a, b) => b.created_at.localeCompare(a.created_at),
      "preco-asc": (a, b) => priceOf(a) - priceOf(b),
      "preco-desc": (a, b) => priceOf(b) - priceOf(a),
      "stock-asc": (a, b) => (stockOf(a) ?? Infinity) - (stockOf(b) ?? Infinity),
    };
    return out.sort(by[f.sort]);
  }, [rows, f, catIds]);

  const active = (Object.keys(EMPTY) as (keyof Filters)[]).filter((k) => k !== "sort" && f[k] !== EMPTY[k]).length;

  const toggle = async (id: number, field: "active" | "featured", value: boolean) => {
    await db().from("products").update({ [field]: value }).eq("id", id);
    refreshStore();
    setRows((rs) => rs && rs.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const sel = "input w-full py-2 text-sm";
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className="input min-w-0 flex-1 sm:max-w-md" placeholder="Pesquisar por nome, marca, referência (SKU) ou n.º…" value={f.q} onChange={(e) => set("q", e.target.value)} />
        <Link href="/admin/produtos/novo" className="btn ml-auto">+ Novo produto</Link>
      </div>

      <div className="card mb-4 grid grid-cols-2 gap-3 p-4 md:grid-cols-4 xl:grid-cols-8">
        <label className="text-xs text-muted">Visibilidade
          <select className={sel} value={f.show} onChange={(e) => set("show", e.target.value as Filters["show"])}>
            <option value="todos">Todos</option><option value="ativos">Visíveis</option><option value="inativos">Escondidos</option>
          </select>
        </label>
        <label className="text-xs text-muted">Marca
          <select className={sel} value={f.brand} onChange={(e) => set("brand", e.target.value)}>
            <option value="">Todas</option>
            {brands.map(([id, b]) => <option key={id} value={id}>{b.title} ({b.n})</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">Categoria
          <select className={sel} value={f.cat} onChange={(e) => set("cat", e.target.value)}>
            <option value="">Todas</option>
            {roots.map((r) => [
              <option key={r.id} value={r.id}>{r.title}</option>,
              ...cats.filter((c) => c.parent_id === r.id).map((c) => <option key={c.id} value={c.id}>&nbsp;&nbsp;— {c.title}</option>),
            ])}
          </select>
        </label>
        <label className="text-xs text-muted">Stock
          <select className={sel} value={f.stock} onChange={(e) => set("stock", e.target.value as Filters["stock"])}>
            <option value="">Todos</option><option value="com">Com stock</option><option value="baixo">Stock baixo (1–3)</option>
            <option value="esgotado">Esgotado</option><option value="sem-controlo">Sem quantidade definida</option>
          </select>
        </label>
        <label className="text-xs text-muted">Mostrar só
          <select className={sel} value={f.extra} onChange={(e) => set("extra", e.target.value as Filters["extra"])}>
            <option value="">—</option><option value="promo">Em promoção</option><option value="destaque">Em destaque</option>
            <option value="novidade">Novidades</option><option value="sem-foto">Sem foto</option><option value="sem-categoria">Sem categoria</option>
          </select>
        </label>
        <div className="text-xs text-muted">Preço (€)
          <div className="flex gap-1">
            <input className={sel} inputMode="decimal" placeholder="mín." value={f.min} onChange={(e) => set("min", e.target.value)} />
            <input className={sel} inputMode="decimal" placeholder="máx." value={f.max} onChange={(e) => set("max", e.target.value)} />
          </div>
        </div>
        <label className="text-xs text-muted">Ordenar
          <select className={sel} value={f.sort} onChange={(e) => set("sort", e.target.value as Filters["sort"])}>
            <option value="nome">Nome (A–Z)</option><option value="recentes">Mais recentes</option>
            <option value="preco-asc">Preço ↑</option><option value="preco-desc">Preço ↓</option><option value="stock-asc">Menos stock</option>
          </select>
        </label>
        <div className="flex items-end">
          <button type="button" onClick={() => setF(EMPTY)} disabled={!active && !f.q}
            className="w-full rounded-full border border-line px-3 py-2 text-sm font-medium hover:bg-sand disabled:opacity-40">
            Limpar filtros{active ? ` (${active})` : ""}
          </button>
        </div>
      </div>

      <p className="mb-2 text-sm text-muted">{rows == null ? "A carregar…" : `${list.length} de ${rows.length} produtos`}</p>

      <div className="card divide-y divide-line">
        {rows != null && list.length === 0 && <p className="p-8 text-center text-sm text-muted">Nenhum produto com estes filtros.</p>}
        {list.map((r) => {
          const stock = stockOf(r);
          return (
            <div key={r.id} className={`flex items-center gap-3 p-3 text-sm sm:gap-4 ${r.active ? "" : "bg-sand/40"}`}>
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-ivory">
                {r.images?.[0] && <Image src={r.images[0].url} alt="" fill sizes="48px" className="object-contain" />}
              </div>
              <Link href={`/admin/produtos/${r.id}`} className="min-w-0 flex-1 font-medium hover:underline">
                <span className="line-clamp-2">{r.title}</span>
                <span className="block text-xs font-normal text-muted">
                  {r.brands?.title ?? "Sem marca"} · {r.variants.length} variantes
                  {stock != null && <> · <span className={stock === 0 ? "font-semibold text-red-700" : stock <= 3 ? "font-semibold text-leather" : ""}>{stock === 0 ? "esgotado" : `stock ${stock}`}</span></>}
                  {!r.active && " · escondido"}
                </span>
              </Link>
              <span className="w-20 shrink-0 text-right">
                {r.price_promo != null && Number(r.price_promo) < Number(r.price)
                  ? <><span className="block text-xs text-muted line-through">{euro(r.price)}</span><span className="text-leather">{euro(r.price_promo)}</span></>
                  : euro(r.price)}
              </span>
              <div className="flex shrink-0 flex-col gap-1 sm:flex-row sm:gap-4">
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={r.featured} onChange={(e) => toggle(r.id, "featured", e.target.checked)} /> Destaque</label>
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={r.active} onChange={(e) => toggle(r.id, "active", e.target.checked)} /> Visível</label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
