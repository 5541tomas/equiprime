"""Reorganiza as categorias da loja (dez. 2026). Cópia do estado anterior em conteudo/backup/."""
import json, os, urllib.request

BASE = os.environ.get("SUPABASE_URL", "https://pspwfnkmmxlkupxqipqs.supabase.co")
H = {"apikey": os.environ.get("SUPABASE_KEY", "proxy-injected"), "Content-Type": "application/json", "Prefer": "return=representation"}

def req(method, path, body=None):
    r = urllib.request.Request(BASE + "/rest/v1" + path, method=method, headers=H,
                               data=json.dumps(body).encode() if body is not None else None)
    raw = urllib.request.urlopen(r, timeout=60).read()
    return json.loads(raw) if raw else None

cats = {c["slug"]: c for c in req("GET", "/categories?select=*")}

def cat(slug, title, parent=None, pos=0, active=True, new_slug=None):
    """Cria ou atualiza uma categoria; devolve o id."""
    pid = cats[parent]["id"] if parent else None
    row = {"title": title, "parent_id": pid, "position": pos, "active": active}
    if new_slug: row["slug"] = new_slug
    if slug in cats:
        c = req("PATCH", f"/categories?id=eq.{cats[slug]['id']}", row)[0]
    else:
        c = req("POST", "/categories", {**row, "slug": slug})[0]
    cats[c["slug"]] = c
    return c["id"]

# ---- árvore nova ----
cat("cavaleiro", "Cavaleiro", pos=1)
for i, (s, t, *ns) in enumerate([
    ("cavaleiro-toques", "Toques"),
    ("cavaleiro-calcas-mulher", "Calças Mulher"),
    ("cavaleiro-calcas-homem", "Calças Homem"),
    ("sem-categoria-roupa-de-concurso-mulher", "Roupa de Concurso", "cavaleiro-roupa-de-concurso"),
    ("cavaleiro-camisolas", "Camisolas e Sweatshirts"),
    ("cavaleiro-polos", "Polos"),
    ("cavaleiro-t-shirts", "T-shirts"),
    ("cavaleiro-casacos", "Casacos, Coletes e Impermeáveis"),
    ("acessorios-luvas", "Luvas"),
    ("cavaleiro-meias", "Meias"),
    ("cavaleiro-cinto", "Cintos"),
    ("seguranca", "Coletes Airbag e Segurança"),
    ("cavaleiro-acessorios", "Malas, Bonés e Óculos"),
]):
    cat(s, t, "cavaleiro", i + 1, new_slug=ns[0] if ns else None)
cat("acessorios", "Acessórios", pos=99, active=False)

cat("cavalo", "Cavalo e Selaria", pos=2)
for i, (s, t) in enumerate([("cavalo-redeas", "Cabeçadas"), ("cavalo-cabecoes", "Cabeções"), ("cavalo-selins-e-acessorios", "Selins e Acessórios"),
                            ("cavalo-estribos", "Estribos"), ("cavalo-cilhas", "Cilhas"), ("cavalo-suadouros", "Suadouros"),
                            ("cavalo-protetor-de-dorso", "Protetores de Dorso"), ("cavalo-orelheiras", "Orelheiras")]):
    cat(s, t, "cavalo", i + 1)

cat("mantas-e-cobrejoes", "Mantas e Cobrejões", pos=3)
cat("cavalo-mantas-de-algodao", "Mantas de Algodão", "mantas-e-cobrejoes", 1)
cat("cavalo-cobrejao-inverno", "Cobrejões", "mantas-e-cobrejoes", 2)

cat("cavalo-protecoes", "Proteções", pos=4)

cat("guloseimas-e-brinquedos", "Guloseimas e Brinquedos", pos=5)
cat("guloseimas", "Guloseimas", "guloseimas-e-brinquedos", 1)
cat("cuidados-likits", "Brinquedos e Recargas Likit", "guloseimas-e-brinquedos", 2)

cat("cuidados", "Higiene e Cuidados", pos=6)
for i, (s, t) in enumerate([("cuidados-champo", "Champôs"), ("cuidados-crina-e-pelo", "Pelo, Crina e Cauda"), ("cuidados-repelentes", "Repelentes de Moscas"),
                            ("cuidados-cascos", "Cascos"), ("cuidados-couro", "Couro e Arreios"), ("tosquia", "Tosquia")]):
    cat(s, t, "cuidados", i + 1)

cat("nutricao-e-saude", "Nutrição e Saúde", pos=7)
cat("nutricao-suplementos", "Suplementos e Lambedores", "nutricao-e-saude", 1)
cat("nutricao-recuperacao", "Músculos, Tendões e Feridas", "nutricao-e-saude", 2)

cat("sem-categoria-estabulo", "Estábulo", pos=8, new_slug="estabulo")
cat("estabulo-rede-de-palha", "Redes de Feno", "estabulo", 3)

# ---- produtos: lista completa de categorias de cada produto alterado ----
C = lambda s: cats[s]["id"]
MOVE = {
    "cavaleiro-casacos": [120, 121],
    "cavaleiro-toques": [192, 193, 194, 195, 196],
    "seguranca": [175],
    "cavaleiro-camisolas": [1, 114, 169],
    "protecoes-caneleiras": [55],
    "protecoes-protetores-de-boleto": [168],
    "cuidados-couro": [2, 4, 5, 177],
    "cuidados-champo": [108],
    "cuidados-likits": [9, 10, 11, 123, 127, 128, 129, 130, 131, 132, 155, 170, 171, 172, 190],
    "guloseimas": [6, 7, 53, 154, 183, 184, 185, 199, 200],
    "nutricao-suplementos": [98, 99, 102, 103, 115, 116, 117, 118, 119],
    "nutricao-recuperacao": [75, 100, 101, 113, 133, 134],
    "cuidados-repelentes": [14, 181, 182],
}
EXTRA = {161: ["cuidados-cascos", "nutricao-suplementos"],                       # Plusvital Hoofcare
         162: ["cavaleiro-roupa-de-concurso", "cavaleiro-polos"],
         238: ["cavaleiro-polos", "cavaleiro-roupa-de-concurso"],
         239: ["cavaleiro-polos", "cavaleiro-roupa-de-concurso"],
         240: ["cavaleiro-polos", "cavaleiro-roupa-de-concurso"]}
plan = {pid: [C(s)] for s, ids in MOVE.items() for pid in ids}
plan.update({pid: [C(s) for s in ss] for pid, ss in EXTRA.items()})
for pid, cids in plan.items():
    req("DELETE", f"/product_categories?product_id=eq.{pid}")
    req("POST", "/product_categories", [{"product_id": pid, "category_id": c} for c in cids])
print("categorias atualizadas; produtos movidos:", len(plan))
