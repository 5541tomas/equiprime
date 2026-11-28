"""Prepara os produtos copiados do fornecedor (Amahorse/Equestro) para importar na loja.
Entrada: pasta com os JSON copiados + colornames.json + pantone.json. Saída: conteudo/amahorse/importar.json"""
import json, glob, re, sys, os, html as H
src, out = sys.argv[1], sys.argv[2]
names = json.load(open(os.path.join(src, "colornames.json")))
EXCLUDE = {"ETU00006X", "ETW00180"}  # sem descrição / versão antiga com 1 só tamanho (existe a ETW00180N)
DUPLICATES = {"ETW00037": 164, "ETW03001": 136, "ETU00012": 146,  # já existem na loja (confirmado por foto)
              "ETW00128": 40, "ETW00175N": 163}                  # muito parecidos com produtos existentes — decisão: não importar
TO_CONFIRM = {}
NAMES = {  # produtos que no fornecedor só têm a referência como nome
    "ETU03062": "Luvas de inverno unissexo em polartech com grip",
    "ETW00325": "T-shirt feminina slim fit em algodão",
    "ETW00327": "T-shirt feminina slim fit com estampa em contraste",
    "ETW00331": "T-shirt feminina com estampa",
    "ETW00332": "T-shirt feminina slim fit com estampa glossy",
    "ETW00333": "T-shirt feminina de treino em algodão",
    "ETW00334": "T-shirt feminina slim fit com estampa e strass",
}
# português do Brasil → Portugal (nomes e textos)
PT = [(r"\bCamisetas?\b", "T-shirt"), (r"\bcamisetas?\b", "t-shirt"), (r"\bMoletom\b", "Sweatshirt"), (r"\bmoletom\b", "sweatshirt"),
      (r"\bJaqueta\b", "Casaco"), (r"\bjaqueta\b", "casaco"), (r"\bzíper\b", "fecho"), (r"\bZíper\b", "Fecho"),
      (r"\bfechamento\b", "fecho"), (r"\besportiv", "desportiv"), (r"\bCoflete\b", "Colete"), (r"\bPólo\b", "Polo"),
      (r"\bPolo feminina\b", "Polo feminino"), (r"\bSoftshell feminina\b", "Softshell feminino"), (r"\bde montaria\b", "de montar"),
      (r"\binserts\b", "inserções"), (r"\bperformante\b", "de alto desempenho"), (r"\bcaimento\b", "corte"), (r"\bprojetad", "concebid"),
      (r"\bpara você\b", "para si"), (r"\bBreeches\b", "Calças"), (r"^Calça\b", "Calças"), (r"^Meia\b", "Meias"), (r"^Luva\b", "Luvas"),
      (r"^Leggings feminino\b", "Leggings femininas"), (r"^Cap Apocalypse femini(na|no)\b", "Toque Apocalypse"),
      (r"^Capacete (do )?apocalipse feminino\b", "Toque Apocalypse feminino"), (r"^Boné unissex de beisebol$", "Boné de basebol unissexo"),
      (r"\bunissex\b", "unissexo"), (r"\bhomologação\b", "homologado"), (r"\bdetalhes em\b", "detalhes em"), (r"\btecido tecnológico\b", "tecido técnico"),
      (r"\bMultilogo\b", "multilogo"), (r"\bTranspirável\b", "Respirável")]
# concordância e nomes mais naturais depois da tradução
TITLE_FIX = [(r"^Casaco (de concurso |para concurso |concurso )?feminina", lambda m: "Casaco " + (m.group(1) or "") + "feminino"),
             (r"^Casaco feminino concurso", "Casaco de concurso feminino"), (r"^Casaco feminino para concurso", "Casaco de concurso feminino"),
             (r"^Sweatshirt técnico feminino", "Sweatshirt técnica feminina"), (r"^Sweatshirt feminino", "Sweatshirt feminina"),
             (r"^Calças slim fit feminina", "Calças slim fit femininas"), (r"^Meias básica leve unissexo", "Meias básicas leves unissexo"),
             (r"^Meias básica unissexo", "Meias básicas unissexo"), (r"^Caixa Básica de Meias Unissex 3 Peças", "Caixa com 3 pares de meias básicas unissexo"),
             (r"^Polo de treino feminina", "Polo de treino feminino"), (r"^Polo concurso feminino", "Polo de concurso feminino"),
             (r"^Polo feminino fecho com botões invisíveis", "Polo feminino com fecho de botões invisíveis"),
             (r"^Calças de cintura alta com grip no joelho RiderTechnology feminino", "Calças femininas de cintura alta com grip no joelho Ridertechnology"),
             (r"^Coleção Black Label Feminina Fraque de Competição com Strass.*", "Fraque de competição feminino Black Label com strass"),
             (r"^Botas modelo Nyx em couro Din\. Crazy Horse", "Botas Equestro modelo Nyx em couro Crazy Horse"),
             (r"impermeável fecho$", "impermeável com fecho"), (r"três botões perfurada$", "três botões perfurado"), (r"^Casaco de concurso feminina", "Casaco de concurso feminino")]
def fix_title(t):
    for a, b in TITLE_FIX: t = re.sub(a, b, t)
    return t
def pt(s):
    for a, b in PT: s = re.sub(a, b, s)
    return s
COLOR_WORDS = {"BLACK": "Preto", "WHITE": "Branco", "NAVY": "Azul-marinho", "GREY": "Cinzento", "GRAY": "Cinzento", "BEIGE": "Bege",
               "BROWN": "Castanho", "RED": "Vermelho", "PINK": "Rosa", "GOLD": "Dourado", "SILVER": "Prateado", "BLUE": "Azul",
               "GREEN": "Verde", "YELLOW": "Amarelo", "ORANGE": "Laranja", "PURPLE": "Roxo", "MATT": "mate", "LIGHT": "claro", "DARK": "escuro"}
def color_pt(n):
    parts = []
    for part in n.split("/"):
        part = re.sub(r"\s*\(\d{2}-\d{4}[A-Z]*\)", "", part).strip()
        words = part.split()
        if all(w in COLOR_WORDS for w in words):
            # cor simples: traduz (BLACK → Preto, LIGHT GREY → Cinzento claro)
            base = [COLOR_WORDS[w] for w in words if w not in ("LIGHT", "DARK", "MATT")]
            mods = [COLOR_WORDS[w] for w in words if w in ("LIGHT", "DARK", "MATT")]
            parts.append(" ".join(base + mods).capitalize())
        else:
            # nome de moda da marca (Navy Blazer, Frost Grey…): mantém-se inteiro, sem meia tradução
            parts.append(" ".join(w.capitalize() for w in words))
    return " / ".join(parts)
def category(t):
    l = t.lower()
    if re.search(r"airbag|proteção traseira", l): return "seguranca"
    if re.search(r"toque|capacete", l): return "cavaleiro-toques"
    if re.search(r"casaco|blazer|fraque", l) and re.search(r"concurso|competição", l): return "sem-categoria-roupa-de-concurso-mulher"
    if re.search(r"calças|leggings", l): return "cavaleiro-calcas-mulher"
    if re.search(r"^polo|^pólo", l): return "cavaleiro-polos"
    if re.search(r"^t-shirt", l): return "cavaleiro-t-shirts"
    if re.search(r"sweatshirt", l): return "cavaleiro-camisolas"
    if re.search(r"casaco|softshell|colete", l): return "cavaleiro-casacos"
    if re.search(r"^meias|caixa básica de meias", l): return "cavaleiro-meias"
    if re.search(r"^luvas", l): return "acessorios-luvas"
    return "cavaleiro-acessorios"  # boné, óculos, mochila, trolley, botas
SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"]
def sort_sizes(s):
    def k(x):
        if x in SIZE_ORDER: return (0, SIZE_ORDER.index(x))
        try: return (1, float(x.replace(",", ".")))
        except ValueError: return (2, x)
    return sorted(dict.fromkeys(s), key=k)
def slugify(s):
    import unicodedata
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:80]
products, skipped = [], []
for f in sorted(glob.glob(os.path.join(src, "products", "*.json"))):
    p = json.load(open(f)); sku = p["sku"]
    if sku in EXCLUDE: skipped.append((sku, "sem descrição" if sku == "ETU00006X" else "versão antiga (só 1 tamanho) — fica a ETW00180N")); continue
    if sku in DUPLICATES: skipped.append((sku, f"já existe (#{DUPLICATES[sku]})")); continue
    title = pt(NAMES.get(sku, p["name"])).strip()
    title = fix_title(title[0].upper() + title[1:])
    cn = names.get(sku, {})
    colors = [(code, color_pt(cn.get(code) or (p["current_color"] or "Única"))) for code in p["colors"]]
    sizes = sort_sizes(p["sizes"])
    variants = []
    multi_color = len(colors) > 1
    for ci, (code, cname) in enumerate(colors):
        img = (p["images"].get(code) or [None])[0]
        for s in sizes:
            opts = {}
            if multi_color: opts["Cor"] = cname
            if len(sizes) > 1 or not multi_color: opts["Tamanho"] = s
            variants.append({"title": " / ".join(opts.values()), "options": opts, "image": img, "sku": f"{sku}-{code}-{s}"})
    main = colors[0][0] if colors else None
    images = list((p["images"].get(main) or [])[:8]) + [v[0] for c, v in p["images"].items() if c != main and v]
    desc = [f"<p>{H.escape(pt(p['description'] or ''))}</p>"]
    if p["specs"]: desc.append("<h3>Características</h3><ul>" + "".join(f"<li>{H.escape(pt(x)).rstrip('.')}</li>" for x in p["specs"]) + "</ul>")
    if p["composition"]: desc.append("<p><strong>Composição:</strong> " + H.escape(" ".join(x.rstrip('.') + "." for x in p["composition"])) + "</p>")
    if p["care"]: desc.append("<p><strong>Cuidados:</strong> " + H.escape(", ".join(pt(x).rstrip('.') for x in p["care"])).capitalize() + ".</p>")
    fit = [pt(x) for x in p["fit"] if not x.startswith("Seleção")]
    if fit: desc.append("<p><strong>Tamanho:</strong> " + H.escape(" ".join(x.rstrip('.') + "." for x in fit)) + "</p>")
    products.append({"sku": sku, "slug": slugify(title) + "-" + sku.lower(), "title": title, "price": p["price"], "category": category(title),
                     "description": "".join(desc), "excerpt": pt(p["description"] or "")[:200], "images": images, "variants": variants,
                     "to_confirm": TO_CONFIRM.get(sku), "source": p["url"]})
json.dump({"products": products, "skipped": skipped}, open(out, "w"), ensure_ascii=False, indent=1)
print(len(products), "produtos |", sum(len(p["variants"]) for p in products), "variantes |", sum(len(p["images"]) for p in products), "fotos")
print("deixados de fora:", skipped)
import collections; print(collections.Counter(p["category"] for p in products))
