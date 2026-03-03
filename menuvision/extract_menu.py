"""Extract menu data from Asia Garten PDF using Gemini Vision."""
import io
import json
import os
import re
import time
from pathlib import Path

import fitz  # PyMuPDF
from google import genai
from PIL import Image

PDF_PATH = Path(__file__).parent / "asia-garten.pdf"
OUTPUT_PATH = Path(__file__).parent / "menu_data_asia_garten.json"

client = genai.Client(api_key=os.environ["GOOGLE_API_KEY"])

EXTRACTION_PROMPT = """You are a restaurant menu data extractor. This is a photo/scan of a restaurant menu page.

This is page {page_num} of a restaurant menu PDF. Extract ALL menu items from this page.

Return this exact JSON structure:
{
  "restaurant": {
    "name": "Restaurant Name (if visible)",
    "cuisine": "cuisine type (Chinese, Indian, Austrian, Japanese, etc.)",
    "tagline": "any subtitle or tagline"
  },
  "sections": [
    {
      "title": "Section Name (in primary language)",
      "title_secondary": "Section name in secondary language (if present, else empty string)",
      "category": "food or drink",
      "note": "Any section note (e.g. 'served with rice', 'Mon-Fri 11-15h')",
      "items": [
        {
          "code": "M1",
          "name": "Dish Name (primary language)",
          "name_secondary": "Name in secondary language (if present)",
          "description": "Brief description (primary language)",
          "description_secondary": "Description in secondary language (if present)",
          "price": "12,90",
          "price_prefix": "",
          "allergens": "A C F",
          "dietary": ["vegan", "spicy"],
          "variants": []
        }
      ]
    }
  ],
  "allergen_legend": {
    "A": "Gluten",
    "B": "Crustaceans"
  },
  "metadata": {
    "languages": ["German", "English"],
    "currency": "EUR"
  }
}

CRITICAL RULES:
1. Extract EVERY item. Do not skip ANY dish, drink, or menu entry.
2. Preserve original item codes/numbers if present (M1, K2, S3, etc.). If none exist, generate sequential codes per section (e.g. A1, A2 for appetizers, M1, M2 for mains).
3. Extract prices EXACTLY as written (preserve comma/period format).
4. If an item has a price prefix like "ab" (starting from), capture it in "price_prefix".
5. If an item has multiple size/quantity variants (e.g. 6 Stk / 12 Stk / 18 Stk at different prices), use the "variants" array:
   [{"label": "6 Stk", "price": "8,90"}, {"label": "12 Stk", "price": "15,90"}]
   In this case, set the main "price" to the smallest variant's price.
6. Capture allergen codes exactly as shown (letters, numbers, or symbols).
7. If an allergen legend is visible anywhere, include it in "allergen_legend".
8. Identify dietary flags from descriptions/icons: vegan, vegetarian, spicy, gluten-free, halal, kosher.
9. If the menu is bilingual, capture BOTH languages. Put the primary/dominant language in name/description and the secondary in name_secondary/description_secondary.
10. For set menus or lunch specials with a fixed price covering multiple choices, create a section with note explaining the format, and list each choice as an item.
11. Classify each section as "food" or "drink".
12. For drinks, still extract name, price, and any size variants.

Return ONLY valid JSON. No markdown fences, no explanatory text.
"""


def call_with_retry(fn, *args, max_retries=3, **kwargs):
    for attempt in range(max_retries):
        try:
            return fn(*args, **kwargs)
        except Exception as e:
            if attempt == max_retries - 1:
                raise
            wait = 2 ** attempt
            print(f"  Retry {attempt + 1}/{max_retries} in {wait}s: {e}")
            time.sleep(wait)


def parse_gemini_json(raw: str) -> dict:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```\w*\n?", "", text)
        text = re.sub(r"\n?```$", "", text)
    text = text.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if match:
        candidate = match.group(0)
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            pass
        candidate = re.sub(r",\s*([\]}])", r"\1", candidate)
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            pass
    text = re.sub(r",\s*([\]}])", r"\1", text)
    return json.loads(text)


def pdf_page_to_image(doc, page_num: int) -> Image.Image:
    page = doc[page_num]
    pix = page.get_pixmap(dpi=200)
    img = Image.open(io.BytesIO(pix.tobytes("png")))
    return img


def extract_page(page_img: Image.Image, page_num: int) -> dict:
    prompt = EXTRACTION_PROMPT.replace("{page_num}", str(page_num))
    buf = io.BytesIO()
    page_img.save(buf, format="PNG")
    buf.seek(0)

    uploaded = genai.types.Part.from_bytes(data=buf.read(), mime_type="image/png")

    def _call():
        return client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[uploaded, prompt],
            config=genai.types.GenerateContentConfig(
                max_output_tokens=65536,
                response_mime_type="application/json",
            ),
        )

    response = call_with_retry(_call)
    raw = response.text
    if response.candidates[0].finish_reason.name == "MAX_TOKENS":
        print(f"  WARNING: Page {page_num} response truncated!")
    return parse_gemini_json(raw)


def merge_pages(pages: list[dict]) -> dict:
    """Merge extraction results from multiple PDF pages."""
    if not pages:
        raise ValueError("No pages extracted")

    merged = pages[0].copy()
    seen_codes = set()

    # Track codes from first page
    for section in merged.get("sections", []):
        for item in section.get("items", []):
            seen_codes.add(item.get("code", ""))

    # Merge subsequent pages
    for page_data in pages[1:]:
        # Merge allergen legend
        if page_data.get("allergen_legend"):
            merged.setdefault("allergen_legend", {})
            merged["allergen_legend"].update(page_data["allergen_legend"])

        # Merge sections, dedup by code
        for section in page_data.get("sections", []):
            deduped_items = []
            for item in section.get("items", []):
                code = item.get("code", "")
                if code not in seen_codes:
                    seen_codes.add(code)
                    deduped_items.append(item)
            if deduped_items:
                section["items"] = deduped_items
                merged["sections"].append(section)

    return merged


def main():
    print(f"Opening PDF: {PDF_PATH}")
    doc = fitz.open(str(PDF_PATH))
    print(f"Pages: {len(doc)}")

    page_results = []
    for i in range(len(doc)):
        print(f"Extracting page {i + 1}...")
        img = pdf_page_to_image(doc, i)
        result = extract_page(img, i + 1)
        item_count = sum(len(s.get("items", [])) for s in result.get("sections", []))
        print(f"  Found {len(result.get('sections', []))} sections, {item_count} items")
        page_results.append(result)

    merged = merge_pages(page_results)
    total_items = sum(len(s.get("items", [])) for s in merged.get("sections", []))
    print(f"\nMerged: {len(merged.get('sections', []))} sections, {total_items} items")

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)
    print(f"Saved: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
