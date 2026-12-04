import { publicDb } from "@/lib/supabase";
import { STORE } from "@/lib/config";
import { stripHtml } from "@/lib/format";
import { isVoucherSlug } from "@/lib/voucher";

// Lista de produtos para o Google Merchant Center (anúncios gratuitos no separador "Shopping")
export const revalidate = 3600;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const money = (n: number) => `${Number(n).toFixed(2)} EUR`;

type Row = {
  id: number; slug: string; title: string; description: string | null; excerpt: string | null;
  price: number; price_promo: number | null; images: { url: string }[] | null;
  brands: { title: string } | null; variants: { stock: number | null; active: boolean }[];
};

export async function GET() {
  const { data } = await publicDb().from("products")
    .select("id,slug,title,description,excerpt,price,price_promo,images,brands(title),variants(stock,active)")
    .eq("active", true);
  const items = ((data ?? []) as unknown as Row[])
    .filter((p) => p.images?.length && !isVoucherSlug(p.slug))
    .map((p) => {
      const vs = p.variants.filter((v) => v.active);
      const inStock = !vs.length || vs.some((v) => v.stock == null || v.stock > 0);
      const desc = stripHtml(p.description || p.excerpt || p.title).slice(0, 4900);
      const promo = p.price_promo != null && Number(p.price_promo) < Number(p.price);
      return `<item>
<g:id>${p.id}</g:id>
<g:title>${esc(p.title.slice(0, 150))}</g:title>
<g:description>${esc(desc)}</g:description>
<g:link>${STORE.url}/product/${p.slug}</g:link>
<g:image_link>${esc(p.images![0].url)}</g:image_link>
${p.images!.slice(1, 10).map((i) => `<g:additional_image_link>${esc(i.url)}</g:additional_image_link>`).join("\n")}
<g:availability>${inStock ? "in_stock" : "out_of_stock"}</g:availability>
<g:price>${money(p.price)}</g:price>
${promo ? `<g:sale_price>${money(p.price_promo!)}</g:sale_price>` : ""}
${p.brands ? `<g:brand>${esc(p.brands.title)}</g:brand>` : ""}
<g:condition>new</g:condition>
<g:identifier_exists>no</g:identifier_exists>
<g:shipping><g:country>PT</g:country><g:price>${money(Number(p.price_promo ?? p.price) >= STORE.freeShippingFrom ? 0 : STORE.shippingCost)}</g:price></g:shipping>
</item>`;
    });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Equi Prime</title>
<link>${STORE.url}</link>
<description>Moda equestre e mimos para o cavalo</description>
${items.join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
