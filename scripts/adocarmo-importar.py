"""Importa conteudo/adocarmo/importar.json (Maximilian Equestrian, via A do Carmo) para a loja.
- Copia as fotos para o armazenamento da loja (pasta adocarmo/)
- Cria/atualiza produtos pelo slug; variantes Cor/Tamanho/Grip; tamanhos esgotados no fornecedor ficam com stock 0
- Produtos novos ficam ESCONDIDOS; --publicar torna-os visíveis
A chave é injetada pelo proxy desta sessão (ou SUPABASE_KEY)."""
import json, os, sys, hashlib, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

BASE = os.environ.get("SUPABASE_URL", "https://pspwfnkmmxlkupxqipqs.supabase.co")
KEY = os.environ.get("SUPABASE_KEY", "proxy-injected")
H = {"apikey": KEY, "Content-Type": "application/json", "Prefer": "return=representation"}
# uso: adocarmo-importar.py [pasta-em-conteudo] [slug-da-marca] [--publicar]
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
DATA = os.path.join(os.path.dirname(__file__), "..", "conteudo", ARGS[0] if ARGS else "adocarmo", "importar.json")
BRAND_SLUG = ARGS[1] if len(ARGS) > 1 else "maximilian-equestrian"

def req(method, path, body=None, headers=None):
    r = urllib.request.Request(BASE + "/rest/v1" + path, method=method, headers=headers or H,
                               data=json.dumps(body).encode() if body is not None else None)
    raw = urllib.request.urlopen(r, timeout=60).read()
    return json.loads(raw) if raw else None

def public_url(path): return f"{BASE}/storage/v1/object/public/products/{path}"

def mirror(src):
    name = src.rsplit("/", 1)[-1]
    path = f"adocarmo/{hashlib.sha1(src.encode()).hexdigest()[:10]}-{name}"
    try:
        urllib.request.urlopen(urllib.request.Request(public_url(path), method="HEAD"), timeout=20)
        return src, public_url(path)
    except urllib.error.HTTPError:
        pass
    ext = name.rsplit(".", 1)[-1].lower()
    ctype = {"webp": "image/webp", "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png"}.get(ext, "image/webp")
    for _ in range(3):
        try:
            data = urllib.request.urlopen(urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
            up = urllib.request.Request(f"{BASE}/storage/v1/object/products/{path}", method="POST", data=data,
                                        headers={"apikey": KEY, "Content-Type": ctype, "x-upsert": "true", "cache-control": "max-age=31536000"})
            urllib.request.urlopen(up, timeout=60)
            return src, public_url(path)
        except Exception as e:
            err = e
    print("  foto falhou:", src, err)
    return src, None

products = json.load(open(DATA))["products"]

if "--publicar" in sys.argv:
    slugs = ",".join(p["slug"] for p in products)
    req("PATCH", f"/products?slug=in.({slugs})", {"active": True})
    print("publicados:", len(products)); sys.exit()

srcs = sorted({u for p in products for u in p["images"]} | {v["image"] for p in products for v in p["variants"] if v["image"]})
print(f"A copiar {len(srcs)} fotos…", flush=True)
with ThreadPoolExecutor(8) as ex:
    urlmap = dict(ex.map(mirror, srcs))
print("fotos copiadas:", sum(1 for v in urlmap.values() if v), flush=True)

brand = req("GET", f"/brands?select=id&slug=eq.{BRAND_SLUG}")[0]["id"]
for n, p in enumerate(products, 1):
    row = {"slug": p["slug"], "title": p["title"], "description": p["description"], "excerpt": p["excerpt"],
           "brand_id": brand, "price": p["price"], "price_promo": p["price_promo"], "active": False, "is_new": True, "featured": False,
           "images": [{"url": urlmap[u], "alt": p["title"]} for u in p["images"] if urlmap.get(u)],
           "seo_title": p["title"], "seo_description": p["excerpt"][:155]}
    ex = req("GET", f"/products?select=id&slug=eq.{p['slug']}")
    if ex:
        pid = ex[0]["id"]; row.pop("active"); req("PATCH", f"/products?id=eq.{pid}", row)
    else:
        pid = req("POST", "/products", row)[0]["id"]
    req("DELETE", f"/variants?product_id=eq.{pid}")
    rows = [{"product_id": pid, "title": v["title"], "options": v["options"], "sku": v["sku"], "stock": v["stock"],
             "price": v.get("price"), "price_promo": v.get("price_promo"),
             "image_url": urlmap.get(v["image"]) if v["image"] else None, "active": True, "position": i}
            for i, v in enumerate(p["variants"])]
    for i in range(0, len(rows), 200):
        req("POST", "/variants", rows[i:i + 200], headers={**H, "Prefer": "return=minimal"})
    req("DELETE", f"/product_categories?product_id=eq.{pid}")
    req("POST", "/product_categories", [{"product_id": pid, "category_id": c} for c in p["categories"]], headers={**H, "Prefer": "return=minimal"})
    print(f"[{n}/{len(products)}] {p['title'][:70]} — {len(rows)} variantes", flush=True)
print("Concluído.")
