import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getBrands } from "@/lib/catalog";
import { publicDb } from "@/lib/supabase";

export const metadata: Metadata = {
  title: "Marcas",
  description: "As marcas de equipamento equestre e cuidados para o cavalo disponíveis na Equi Prime.",
  alternates: { canonical: "/brands" },
};
export const revalidate = 300;

export default async function BrandsPage() {
  const [brands, { data }] = await Promise.all([
    getBrands(),
    publicDb().from("products").select("brand_id").eq("active", true),
  ]);
  const count = new Map<number, number>();
  for (const r of data ?? []) if (r.brand_id) count.set(r.brand_id, (count.get(r.brand_id) ?? 0) + 1);
  // só marcas com produtos visíveis; com logótipo primeiro, depois por nº de produtos
  const list = brands
    .filter((b) => count.get(b.id))
    .sort((a, b) => Number(!!b.logo_url) - Number(!!a.logo_url) || (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:py-14">
      <p className="eyebrow">As nossas marcas</p>
      <h1 className="mt-2 font-serif text-5xl">Marcas</h1>
      <p className="mt-3 max-w-xl text-muted">Trabalhamos apenas com marcas reconhecidas, escolhidas por quem monta.</p>

      <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {list.map((b) => (
          <Link key={b.id} href={`/brand/${b.slug}`}
            className="group flex flex-col items-center rounded-2xl border border-line bg-white px-4 pb-4 pt-6 text-center transition hover:-translate-y-0.5 hover:border-ink hover:shadow-md">
            <div className="flex h-20 w-full items-center justify-center md:h-24">
              {b.logo_url ? (
                <Image src={b.logo_url} alt={b.title} width={240} height={96} className="max-h-full w-auto max-w-[85%] object-contain" />
              ) : (
                <span className="font-serif text-2xl leading-tight md:text-3xl">{b.title}</span>
              )}
            </div>
            <span className="mt-4 w-full border-t border-line pt-3 text-xs text-muted">
              {b.logo_url && <span className="block text-sm font-medium text-ink">{b.title}</span>}
              {count.get(b.id)} {count.get(b.id) === 1 ? "produto" : "produtos"}
              <span className="ml-1 inline-block transition group-hover:translate-x-0.5">→</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
