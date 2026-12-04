import { STORE } from "./config";

/** <script type="application/ld+json"> seguro (sem fechar a tag por engano). */
export const ldJson = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });

/** Migalhas de pão para o Google (aparecem no resultado em vez do endereço). */
export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [{ name: "Início", path: "/" }, ...items].map((it, i) => ({
    "@type": "ListItem", position: i + 1, name: it.name, item: `${STORE.url}${it.path}`,
  })),
});
