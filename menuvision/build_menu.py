"""Build HTML menu from menu_data_asia_garten.json + generated images."""
import base64
import html as html_mod
import json
import re
from pathlib import Path

DATA_PATH = Path(__file__).parent / "menu_data_asia_garten.json"
IMAGES_DIR = Path(__file__).parent / "images" / "asia_garten"
OUTPUT_HTML = Path(__file__).parent / "Asia_Garten_Menu.html"

CURRENCY_MAP = {
    "EUR": "\u20ac", "USD": "$", "GBP": "\u00a3", "CHF": "CHF ",
    "JPY": "\u00a5", "CNY": "\u00a5", "INR": "\u20b9", "AUD": "A$",
    "CAD": "C$", "GBP": "\u00a3", "THB": "\u0e3f",
}

GRADIENT_COLORS = [
    ("#c41e3a", "#8b0000"), ("#ff6b6b", "#ee5a24"), ("#fdcb6e", "#e17055"),
    ("#00b894", "#00cec9"), ("#6c5ce7", "#a29bfe"), ("#e17055", "#d63031"),
    ("#00cec9", "#0984e3"), ("#fab1a0", "#e17055"), ("#e8a87c", "#d4956b"),
    ("#fd79a8", "#e84393"),
]

# Snapshot exchange rates (base: USD)
RATES = {"EUR": 0.92, "USD": 1.00, "GBP": 0.79, "AUD": 1.54, "CAD": 1.36}
RATE_SYMBOLS = {"EUR": "\u20ac", "USD": "$", "GBP": "\u00a3", "AUD": "A$", "CAD": "C$"}


def _parse_price_numeric(price: str) -> str:
    matches = re.findall(r"(\d+[.,]\d+)", price)
    if matches:
        return str(float(matches[-1].replace(",", ".")))
    matches2 = re.findall(r"(\d+)", price)
    if matches2:
        return matches2[-1]
    return "0"


def find_image(code: str, images_dir: Path):
    if not images_dir.is_dir():
        return None
    for ext in ("jpg", "jpeg", "webp", "png"):
        candidate = images_dir / f"{code}.{ext}"
        if candidate.exists():
            return candidate
    for f in images_dir.iterdir():
        if f.stem.lower() == code.lower() and f.suffix.lower() in (".jpg", ".jpeg", ".webp", ".png"):
            return f
    return None


def make_placeholder_svg(code: str, name: str, secondary: str = "") -> str:
    idx = hash(code) % len(GRADIENT_COLORS)
    c1, c2 = GRADIENT_COLORS[idx]
    display = html_mod.escape(secondary[:12] if secondary else name[:12])
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="220" height="180" viewBox="0 0 220 180">
  <defs><linearGradient id="g{code}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" style="stop-color:{c1}"/>
    <stop offset="100%" style="stop-color:{c2}"/>
  </linearGradient></defs>
  <rect width="220" height="180" fill="url(#g{code})" rx="12"/>
  <text x="110" y="75" text-anchor="middle" fill="rgba(255,255,255,0.25)" font-size="56" font-family="serif">{html_mod.escape(code)}</text>
  <text x="110" y="120" text-anchor="middle" fill="white" font-size="26" font-family="serif" opacity="0.9">{display}</text>
  <text x="110" y="148" text-anchor="middle" fill="rgba(255,255,255,0.6)" font-size="11" font-family="sans-serif">{html_mod.escape(name[:30])}</text>
</svg>'''
    b64 = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    return f"data:image/svg+xml;base64,{b64}"


def image_src(code: str, name: str, secondary: str, images_dir: Path) -> str:
    real = find_image(code, images_dir)
    if real:
        with open(real, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"
    return make_placeholder_svg(code, name, secondary)


def build_html(data: dict) -> str:
    restaurant = data["restaurant"]
    sections = data["sections"]
    currency = data["metadata"].get("currency", "EUR")
    symbol = CURRENCY_MAP.get(currency, currency + " ")
    allergen_legend = data.get("allergen_legend", {})

    food_sections = [s for s in sections if s["category"] == "food"]
    drink_sections = [s for s in sections if s["category"] == "drink"]

    # Build category pills
    categories = []
    for s in food_sections:
        cat_id = re.sub(r"[^a-z0-9]", "", s["title"].lower())
        categories.append({"id": cat_id, "title": s["title"]})

    # Build food grid items
    food_items_html = []
    for section in food_sections:
        sec_id = re.sub(r"[^a-z0-9]", "", section["title"].lower())
        food_items_html.append(f'<div class="section-header" data-category="{sec_id}" id="sec-{sec_id}">')
        food_items_html.append(f'  <h2>{html_mod.escape(section["title"])}</h2>')
        if section.get("title_secondary"):
            food_items_html.append(f'  <p class="section-sub">{html_mod.escape(section["title_secondary"])}</p>')
        if section.get("note"):
            food_items_html.append(f'  <p class="section-note">{html_mod.escape(section["note"])}</p>')
        food_items_html.append('</div>')

        for item in section["items"]:
            code = item["code"]
            name = html_mod.escape(item["name"])
            secondary = html_mod.escape(item.get("name_secondary", ""))
            desc = html_mod.escape(item.get("description", ""))
            price = html_mod.escape(item.get("price", ""))
            price_num = _parse_price_numeric(item.get("price", "0"))
            prefix = html_mod.escape(item.get("price_prefix", ""))
            allergens = html_mod.escape(item.get("allergens", ""))
            src = image_src(code, item["name"], item.get("name_secondary", ""), IMAGES_DIR)

            dietary_badges = ""
            for d in item.get("dietary", []):
                dietary_badges += f'<span class="dietary-badge">{html_mod.escape(d)}</span>'

            variants_html = ""
            if item.get("variants"):
                variants_html = '<div class="variants">'
                for v in item["variants"]:
                    vp = _parse_price_numeric(v["price"])
                    variants_html += f'<span class="variant" data-price="{vp}">{html_mod.escape(v["label"])}: {symbol}{html_mod.escape(v["price"])}</span>'
                variants_html += '</div>'

            food_items_html.append(f'''<div class="menu-item" data-category="{sec_id}" data-code="{code}" data-price="{price_num}">
  <div class="item-image">
    <img src="{src}" alt="{name}" loading="lazy">
    <div class="item-overlay">
      <div class="item-code">{code}</div>
      <div class="item-name">{name}</div>
      {f'<div class="item-secondary">{secondary}</div>' if secondary else ''}
      <div class="item-price" data-price="{price_num}">{prefix}{symbol}{price}</div>
      {f'<div class="item-allergens">{allergens}</div>' if allergens else ''}
      {dietary_badges}
      {variants_html}
    </div>
    <div class="check-mark">&#10003;</div>
  </div>
</div>''')

    # Build drink sections
    drinks_html = ""
    if drink_sections:
        drinks_html = '<div class="drinks-section"><h2>Getr\u00e4nke</h2>'
        for section in drink_sections:
            drinks_html += f'<h3>{html_mod.escape(section["title"])}</h3>'
            if section.get("note"):
                drinks_html += f'<p class="section-note">{html_mod.escape(section["note"])}</p>'
            drinks_html += '<div class="drink-list">'
            for item in section["items"]:
                price_num = _parse_price_numeric(item.get("price", "0"))
                drinks_html += f'''<div class="drink-item">
  <span class="drink-name">{html_mod.escape(item["name"])}</span>
  <span class="drink-price" data-price="{price_num}">{symbol}{html_mod.escape(item.get("price", ""))}</span>
</div>'''
            drinks_html += '</div>'
        drinks_html += '</div>'

    # Allergen legend
    allergen_html = ""
    if allergen_legend:
        allergen_html = '<div class="allergen-legend"><h3>Allergene</h3><div class="allergen-grid">'
        for code_key, label in allergen_legend.items():
            allergen_html += f'<div class="allergen-item"><span class="allergen-code">{html_mod.escape(code_key)}</span> {html_mod.escape(label)}</div>'
        allergen_html += '</div></div>'

    # Category pills HTML
    pills_html = ""
    for cat in categories:
        pills_html += f'<button class="pill" data-target="{cat["id"]}">{html_mod.escape(cat["title"])}</button>'

    tagline = html_mod.escape(restaurant.get("tagline", ""))
    rates_json = json.dumps(RATES)
    symbols_json = json.dumps(RATE_SYMBOLS)

    return f'''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{html_mod.escape(restaurant["name"])} - Speisekarte</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=Inter:wght@300;400;500;600&family=Noto+Sans+SC:wght@400;700&display=swap" rel="stylesheet">
<style>
*{{margin:0;padding:0;box-sizing:border-box}}
body{{background:#0a0a0a;color:#e8e8e8;font-family:'Inter',sans-serif;overflow-x:hidden;-webkit-font-smoothing:antialiased}}
.header{{text-align:center;padding:2rem 1rem 1rem;position:sticky;top:0;z-index:100;background:linear-gradient(180deg,#0a0a0a 60%,transparent)}}
.header h1{{font-family:'Playfair Display',serif;font-size:1.8rem;letter-spacing:0.08em;color:#fff;text-transform:uppercase}}
.header .tagline{{color:#888;font-size:0.85rem;margin-top:0.3rem;letter-spacing:0.05em}}
.currency-btn{{position:absolute;right:1rem;top:1.5rem;background:#222;border:1px solid #333;color:#ccc;padding:0.3rem 0.7rem;border-radius:1rem;font-size:0.85rem;cursor:pointer}}
.currency-btn:hover{{background:#333}}
.tabs{{display:flex;justify-content:center;gap:0.5rem;padding:0.8rem 1rem;position:sticky;top:5rem;z-index:99;background:#0a0a0a}}
.tab{{background:#1a1a1a;border:1px solid #333;color:#999;padding:0.4rem 1.2rem;border-radius:2rem;cursor:pointer;font-size:0.85rem;transition:all 0.2s}}
.tab.active{{background:#c41e3a;border-color:#c41e3a;color:#fff}}
.pills{{display:flex;gap:0.4rem;padding:0.5rem 1rem;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none}}
.pills::-webkit-scrollbar{{display:none}}
.pill{{background:#1a1a1a;border:1px solid #2a2a2a;color:#888;padding:0.3rem 0.8rem;border-radius:1.5rem;font-size:0.75rem;white-space:nowrap;cursor:pointer;transition:all 0.2s;flex-shrink:0}}
.pill.active{{background:#c41e3a;border-color:#c41e3a;color:#fff}}
.grid-container{{padding:0.5rem}}
.section-header{{padding:1.5rem 1rem 0.5rem;text-align:center}}
.section-header h2{{font-family:'Playfair Display',serif;font-size:1.3rem;color:#ddd;letter-spacing:0.05em}}
.section-sub{{color:#888;font-size:0.8rem;margin-top:0.2rem}}
.section-note{{color:#c41e3a;font-size:0.75rem;margin-top:0.3rem;font-style:italic}}
.menu-grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:0 3px}}
.menu-item{{aspect-ratio:9/13;position:relative;overflow:hidden;border-radius:6px;cursor:pointer;transition:transform 0.15s}}
.menu-item:active{{transform:scale(0.97)}}
.item-image{{width:100%;height:100%;position:relative}}
.item-image img{{width:100%;height:100%;object-fit:cover}}
.item-overlay{{position:absolute;bottom:0;left:0;right:0;padding:0.5rem;background:linear-gradient(transparent,rgba(0,0,0,0.85));display:flex;flex-direction:column;justify-content:flex-end;min-height:40%}}
.item-code{{color:rgba(255,255,255,0.4);font-size:0.6rem;letter-spacing:0.1em}}
.item-name{{color:#fff;font-size:0.75rem;font-weight:500;line-height:1.2;margin-top:0.15rem}}
.item-secondary{{color:rgba(255,255,255,0.6);font-size:0.65rem}}
.item-price{{color:#c41e3a;font-weight:600;font-size:0.8rem;margin-top:0.2rem}}
.item-allergens{{color:rgba(255,255,255,0.4);font-size:0.55rem;margin-top:0.1rem}}
.dietary-badge{{display:inline-block;background:rgba(0,180,148,0.3);color:#00b894;font-size:0.55rem;padding:0.1rem 0.3rem;border-radius:0.2rem;margin:0.1rem 0.05rem 0}}
.variants{{margin-top:0.2rem}}
.variant{{display:inline-block;color:rgba(255,255,255,0.5);font-size:0.55rem;margin-right:0.4rem}}
.check-mark{{position:absolute;top:0.4rem;right:0.4rem;width:1.5rem;height:1.5rem;border-radius:50%;background:#00b894;color:#fff;display:none;align-items:center;justify-content:center;font-size:0.9rem;font-weight:bold}}
.menu-item.selected .check-mark{{display:flex}}
.menu-item.selected{{outline:2px solid #00b894;outline-offset:-2px}}
.selection-panel{{display:none;padding:1rem;max-width:600px;margin:0 auto}}
.selection-panel.active{{display:block}}
.receipt{{background:#111;border:1px solid #222;border-radius:8px;padding:1rem}}
.receipt-item{{display:flex;justify-content:space-between;align-items:center;padding:0.6rem 0;border-bottom:1px solid #1a1a1a}}
.receipt-item:last-child{{border-bottom:none}}
.receipt-name{{flex:1;font-size:0.85rem}}
.receipt-qty{{display:flex;align-items:center;gap:0.5rem;margin:0 1rem}}
.receipt-qty button{{width:1.5rem;height:1.5rem;border-radius:50%;border:1px solid #444;background:#222;color:#ccc;cursor:pointer;font-size:0.85rem;display:flex;align-items:center;justify-content:center}}
.receipt-qty span{{min-width:1.2rem;text-align:center;font-size:0.85rem}}
.receipt-price{{color:#c41e3a;font-weight:600;font-size:0.9rem;min-width:4rem;text-align:right}}
.receipt-total{{display:flex;justify-content:space-between;padding:1rem 0 0;margin-top:0.5rem;border-top:2px solid #333;font-size:1.1rem;font-weight:600}}
.receipt-total .total-price{{color:#c41e3a}}
.drinks-section{{padding:1.5rem 1rem;max-width:600px;margin:0 auto}}
.drinks-section h2{{font-family:'Playfair Display',serif;font-size:1.3rem;color:#ddd;margin-bottom:1rem;text-align:center}}
.drinks-section h3{{color:#999;font-size:0.9rem;margin:1rem 0 0.5rem;letter-spacing:0.05em}}
.drink-list{{border-top:1px solid #1a1a1a}}
.drink-item{{display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid #1a1a1a}}
.drink-name{{color:#ccc;font-size:0.85rem}}
.drink-price{{color:#c41e3a;font-weight:500;font-size:0.85rem}}
.allergen-legend{{padding:1.5rem 1rem;max-width:600px;margin:0 auto}}
.allergen-legend h3{{color:#999;font-size:0.9rem;margin-bottom:0.8rem;text-align:center}}
.allergen-grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:0.4rem}}
.allergen-item{{color:#888;font-size:0.75rem;padding:0.3rem}}
.allergen-code{{color:#c41e3a;font-weight:600;margin-right:0.3rem}}
.footer{{text-align:center;padding:2rem 1rem;color:#444;font-size:0.7rem}}
@media(max-width:480px){{
  .menu-grid{{grid-template-columns:repeat(2,1fr)}}
  .header h1{{font-size:1.4rem}}
}}
</style>
</head>
<body>

<div class="header">
  <h1>{html_mod.escape(restaurant["name"])}</h1>
  {f'<div class="tagline">{tagline}</div>' if tagline else '<div class="tagline">Chinesische K\u00fcche</div>'}
  <button class="currency-btn" id="currencyBtn">{symbol.strip()}</button>
</div>

<div class="tabs">
  <button class="tab active" data-tab="menu">Speisekarte</button>
  <button class="tab" data-tab="selection">Auswahl <span id="selCount"></span></button>
</div>

<div id="menuView">
  <div class="pills" id="pillsBar">
    {pills_html}
  </div>
  <div class="grid-container">
    <div class="menu-grid">
      {"".join(food_items_html)}
    </div>
  </div>
  {drinks_html}
  {allergen_html}
</div>

<div class="selection-panel" id="selectionView">
  <div class="receipt" id="receipt"></div>
</div>

<div class="footer">
  Asia Garten &middot; Speisekarte &middot; Powered by MenuVision
</div>

<script>
const RATES = {rates_json};
const SYMBOLS = {symbols_json};
const SOURCE_CURRENCY = "{currency}";
let currentCurrency = localStorage.getItem("menuCurrency") || SOURCE_CURRENCY;
const selected = new Map();

// Currency conversion
function convertPrice(amount, from, to) {{
  if (from === to) return amount;
  const inUSD = amount / (RATES[from] || 1);
  return inUSD * (RATES[to] || 1);
}}

function formatPrice(amount) {{
  const sym = SYMBOLS[currentCurrency] || currentCurrency;
  return sym + amount.toFixed(2).replace(".", ",");
}}

function updateAllPrices() {{
  document.querySelectorAll("[data-price]").forEach(el => {{
    const orig = parseFloat(el.dataset.price);
    if (isNaN(orig)) return;
    const converted = convertPrice(orig, SOURCE_CURRENCY, currentCurrency);
    const sym = SYMBOLS[currentCurrency] || currentCurrency;
    el.textContent = sym + converted.toFixed(2).replace(".", ",");
  }});
  document.getElementById("currencyBtn").textContent = (SYMBOLS[currentCurrency] || currentCurrency).trim();
  renderReceipt();
}}

// Currency toggle
const currencies = Object.keys(RATES);
document.getElementById("currencyBtn").addEventListener("click", () => {{
  const idx = currencies.indexOf(currentCurrency);
  currentCurrency = currencies[(idx + 1) % currencies.length];
  localStorage.setItem("menuCurrency", currentCurrency);
  updateAllPrices();
}});

// Tabs
document.querySelectorAll(".tab").forEach(tab => {{
  tab.addEventListener("click", () => {{
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    const target = tab.dataset.tab;
    document.getElementById("menuView").style.display = target === "menu" ? "" : "none";
    document.getElementById("selectionView").classList.toggle("active", target === "selection");
    if (target === "selection") renderReceipt();
  }});
}});

// Category pills
document.querySelectorAll(".pill").forEach(pill => {{
  pill.addEventListener("click", () => {{
    document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    const target = pill.dataset.target;
    const el = document.getElementById("sec-" + target);
    if (el) el.scrollIntoView({{ behavior: "smooth", block: "start" }});
  }});
}});

// Item selection
document.querySelectorAll(".menu-item").forEach(item => {{
  item.addEventListener("click", () => {{
    const code = item.dataset.code;
    const price = parseFloat(item.dataset.price) || 0;
    const name = item.querySelector(".item-name")?.textContent || code;
    if (selected.has(code)) {{
      selected.delete(code);
      item.classList.remove("selected");
    }} else {{
      selected.set(code, {{ name, price, qty: 1 }});
      item.classList.add("selected");
    }}
    updateSelCount();
  }});
}});

function updateSelCount() {{
  const count = selected.size;
  document.getElementById("selCount").textContent = count > 0 ? `(${{count}})` : "";
}}

function renderReceipt() {{
  const receipt = document.getElementById("receipt");
  if (selected.size === 0) {{
    receipt.innerHTML = '<p style="text-align:center;color:#666;padding:2rem">Tippe auf Gerichte um sie auszuw\u00e4hlen</p>';
    return;
  }}
  let html = "";
  let total = 0;
  selected.forEach((item, code) => {{
    const converted = convertPrice(item.price, SOURCE_CURRENCY, currentCurrency);
    const lineTotal = converted * item.qty;
    total += lineTotal;
    html += `<div class="receipt-item">
      <div class="receipt-name">${{item.name}}</div>
      <div class="receipt-qty">
        <button onclick="changeQty('${{code}}',-1)">-</button>
        <span>${{item.qty}}</span>
        <button onclick="changeQty('${{code}}',1)">+</button>
      </div>
      <div class="receipt-price">${{formatPrice(lineTotal)}}</div>
    </div>`;
  }});
  html += `<div class="receipt-total"><span>Gesamt</span><span class="total-price">${{formatPrice(total)}}</span></div>`;
  receipt.innerHTML = html;
}}

window.changeQty = function(code, delta) {{
  const item = selected.get(code);
  if (!item) return;
  item.qty = Math.max(0, item.qty + delta);
  if (item.qty === 0) {{
    selected.delete(code);
    document.querySelector(`.menu-item[data-code="${{code}}"]`)?.classList.remove("selected");
    updateSelCount();
  }}
  renderReceipt();
}};

// Scroll spy for pills
const observer = new IntersectionObserver(entries => {{
  entries.forEach(entry => {{
    if (entry.isIntersecting) {{
      const cat = entry.target.dataset.category;
      document.querySelectorAll(".pill").forEach(p => {{
        p.classList.toggle("active", p.dataset.target === cat);
      }});
      const active = document.querySelector(".pill.active");
      if (active) active.scrollIntoView({{ behavior: "smooth", inline: "center", block: "nearest" }});
    }}
  }});
}}, {{ threshold: 0.3 }});
document.querySelectorAll(".section-header").forEach(h => observer.observe(h));

// Init currency
if (currentCurrency !== SOURCE_CURRENCY) updateAllPrices();
</script>
</body>
</html>'''


def main():
    with open(DATA_PATH, encoding="utf-8") as f:
        data = json.load(f)

    html = build_html(data)
    with open(OUTPUT_HTML, "w", encoding="utf-8") as f:
        f.write(html)

    size_kb = OUTPUT_HTML.stat().st_size / 1024
    print(f"Built: {OUTPUT_HTML} ({size_kb:.0f} KB)")

    img_count = sum(1 for _ in IMAGES_DIR.glob("*.jpg")) if IMAGES_DIR.exists() else 0
    total_items = sum(len(s["items"]) for s in data["sections"])
    print(f"Images: {img_count}/{total_items} items have photos")


if __name__ == "__main__":
    main()
