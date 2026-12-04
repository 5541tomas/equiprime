import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Listing from "@/components/Listing";
import { descendantIds, getCategories, listProducts, type Sort } from "@/lib/catalog";
import { STORE } from "@/lib/config";
import { breadcrumbLd, ldJson } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ sort?: Sort }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const all = await getCategories();
  const c = all.find((x) => x.slug === slug);
  if (!c) return {};
  const parent = c.parent_id ? all.find((x) => x.id === c.parent_id) : null;
  const products = await listProducts({ categoryIds: descendantIds(all, c.id) });
  const brands = [...new Set(products.map((p) => p.brands?.title).filter(Boolean))].slice(0, 3);
  const what = parent ? `${c.title} (${parent.title.toLowerCase()})` : c.title;
  return {
    title: parent ? `${c.title} — ${parent.title}` : `${c.title} — Loja Equestre Online`,
    description: `${what}: ${products.length} artigos${brands.length ? ` de marcas como ${brands.join(", ")}` : ""}. Envio CTT para Portugal, ilhas e Europa — grátis acima de ${STORE.freeShippingFrom} €. Ajuda por WhatsApp.`,
    alternates: { canonical: `/category/${slug}` },
    openGraph: products[0]?.images?.[0] ? { images: [products[0].images[0].url] } : undefined,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { sort } = await searchParams;
  const all = await getCategories();
  const c = all.find((x) => x.slug === slug);
  if (!c) notFound();
  const parent = c.parent_id ? all.find((x) => x.id === c.parent_id) : null;
  const products = await listProducts({ categoryIds: descendantIds(all, c.id), sort });
  const crumbs = [...(parent ? [{ name: parent.title, path: `/category/${parent.slug}` }] : []), { name: c.title, path: `/category/${c.slug}` }];
  return (
    <>
    <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(breadcrumbLd(crumbs))} />
    <Listing
      title={c.title}
      products={products}
      sort={sort}
      subcats={all.filter((x) => x.parent_id === c.id)}
      crumbs={[...(parent ? [{ href: `/category/${parent.slug}`, label: parent.title }] : []), { href: `/category/${c.slug}`, label: c.title }]}
    />
    </>
  );
}
