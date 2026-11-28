"""Importa conteudo/amahorse/importar.json para a loja.
- Copia as fotos do fornecedor para o armazenamento da loja (pasta amahorse/)
- Cria/atualiza produtos (pelo slug), variantes e categorias
- Os produtos ficam ESCONDIDOS (active=false) até serem aprovados
Uso: python3 scripts/amahorse-importar.py [--publicar]   (--publicar só torna visíveis os já importados)
A chave secreta é injetada no cabeçalho apikey pelo proxy desta sessão (ou SUPABASE_KEY)."""
import json, os, sys, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

BASE = os.environ.get("SUPABASE_URL", "https://pspwfnkmmxlkupxqipqs.supabase.co")
KEY = os.environ.get("SUPABASE_KEY", "proxy-injected")
H = {"apikey": KEY, "Content-Type": "application/json", "Prefer": "return=representation"}
DATA = os.path.join(os.path.dirname(__file__), "..", "conteudo", "amahorse", "importar.json")

def req(method, path, body=None, headers=None):
    r = urllib.request.Request(BASE + "/rest/v1" + path, method=method, headers=headers or H,
                               data=json.dumps(body).encode() if body is not None else None)
    raw = urllib.request.urlopen(r, timeout=60).read()
    return json.loads(raw) if raw else None

def public_url(path):
    return f"{BASE}/storage/v1/object/public/products/{path}"

def mirror(src):
    """Copia uma foto do fornecedor para o armazenamento da loja (se ainda não existir)."""
    path = "amahorse/" + src.rsplit("/", 1)[-1]
    try:
        urllib.request.urlopen(urllib.request.Request(public_url(path), method="HEAD"), timeout=20)
        return src, public_url(path)
    except urllib.error.HTTPError:
        pass
    try:
        data = urllib.request.urlopen(urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
        up = urllib.request.Request(f"{BASE}/storage/v1/object/products/{path}", method="POST", data=data,
                                    headers={"apikey": KEY, "Content-Type": "image/webp", "x-upsert": "true", "cache-control": "max-age=31536000"})
        urllib.request.urlopen(up, timeout=60)
        return src, public_url(path)
    except Exception as e:
        print("  foto falhou:", src, e)
        return src, None

d = json.load(open(DATA))
products = d["products"]

if "--publicar" in sys.argv:
    slugs = ",".join(p["slug"] for p in products if not p.get("to_confirm"))
    req("PATCH", f"/products?slug=in.({slugs})", {"active": True})
    print("publicados:", len([p for p in products if not p.get("to_confirm")]))
    sys.exit()

# 1) fotos
srcs = sorted({u for p in products for u in p["images"]} | {v["image"] for p in products for v in p["variants"] if v["image"]})
print(f"A copiar {len(srcs)} fotos…")
with ThreadPoolExecutor(6) as ex:
    urlmap = dict(ex.map(mirror, srcs))
print("fotos copiadas:", sum(1 for v in urlmap.values() if v))

# 2) produtos
brand = req("GET", "/brands?select=id&slug=eq.equestro")[0]["id"]
cats = {c["slug"]: c["id"] for c in req("GET", "/categories?select=id,slug")}
for n, p in enumerate(products, 1):
    row = {"slug": p["slug"], "title": p["title"], "description": p["description"], "excerpt": p["excerpt"],
           "brand_id": brand, "price": p["price"], "price_promo": None, "active": False, "is_new": True, "featured": False,
           "images": [{"url": urlmap[u], "alt": p["title"]} for u in p["images"] if urlmap.get(u)],
           "seo_title": p["title"], "seo_description": p["excerpt"][:155]}
    ex = req("GET", f"/products?select=id&slug=eq.{p['slug']}")
    pid = ex[0]["id"] if ex else req("POST", "/products", row)[0]["id"]
    if ex:
        row.pop("active")  # não mexer na visibilidade de produtos já importados
        req("PATCH", f"/products?id=eq.{pid}", row)
    req("DELETE", f"/variants?product_id=eq.{pid}")
    rows = [{"product_id": pid, "title": v["title"], "options": v["options"], "sku": v["sku"],
             "image_url": urlmap.get(v["image"]) if v["image"] else None, "active": True, "position": i}
            for i, v in enumerate(p["variants"])]
    for i in range(0, len(rows), 200):
        req("POST", "/variants", rows[i:i + 200], headers={**H, "Prefer": "return=minimal"})
    req("DELETE", f"/product_categories?product_id=eq.{pid}")
    req("POST", "/product_categories", [{"product_id": pid, "category_id": cats[p["category"]]}], headers={**H, "Prefer": "return=minimal"})
    print(f"[{n}/{len(products)}] {p['title'][:60]} — {len(rows)} variantes")
print("Concluído. Produtos escondidos até aprovação.")
