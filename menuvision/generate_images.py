"""Generate food images for Asia Garten menu using Gemini 2.5 Flash Image."""
import io
import json
import os
import time
from pathlib import Path

from google import genai
from PIL import Image

DATA_PATH = Path(__file__).parent / "menu_data_asia_garten.json"
IMAGES_DIR = Path(__file__).parent / "images" / "asia_garten"

client = genai.Client(api_key=os.environ["GOOGLE_API_KEY"])


def build_food_prompt(name: str, description: str, cuisine: str = "") -> str:
    cuisine_context = f" {cuisine}" if cuisine else ""
    food_desc = f"{name}"
    if description and description != name:
        food_desc += f" ({description})"

    return (
        f"A photo of {food_desc} at a{cuisine_context} restaurant. "
        f"Taken casually with a phone from across the table at a 45-degree angle. "
        f"The plate sits on a dark wooden table and takes up only 30% of the frame. "
        f"Lots of visible table surface around the plate. Chopsticks, napkins, "
        f"a glass of water, and small side dishes scattered naturally nearby. "
        f"Blurred restaurant interior in the background — other diners, pendant lights, "
        f"wooden chairs visible but out of focus. Warm ambient lighting. "
        f"NOT a close-up. NOT professional food photography. "
        f"It looks like someone quickly snapped a photo before eating."
    )


def prepare_for_image_gen(name, name_secondary, description):
    display_name = name
    if name_secondary:
        if any(ord(c) > 0x2E80 for c in name):
            display_name = name_secondary
            description = description or name
        else:
            description = description or name_secondary
    return display_name, description


def generate_image(name: str, description: str, output_path: Path, cuisine: str = ""):
    prompt = build_food_prompt(name, description, cuisine)

    response = client.models.generate_content(
        model="gemini-2.5-flash-image",
        contents=prompt,
        config=genai.types.GenerateContentConfig(
            response_modalities=["TEXT", "IMAGE"],
        ),
    )

    for part in response.candidates[0].content.parts:
        if part.inline_data is not None:
            img = Image.open(io.BytesIO(part.inline_data.data)).convert("RGB")
            w, h = img.size
            side = min(w, h)
            left = (w - side) // 2
            top = (h - side) // 2
            img = img.crop((left, top, left + side, top + side))
            img = img.resize((800, 800), Image.LANCZOS)
            img.save(str(output_path), "JPEG", quality=82)
            return True
    return False


def call_with_retry(fn, *args, max_retries=3, **kwargs):
    for attempt in range(max_retries):
        try:
            return fn(*args, **kwargs)
        except Exception as e:
            if attempt == max_retries - 1:
                raise
            wait = 2 ** attempt
            print(f"    Retry {attempt + 1}/{max_retries} in {wait}s: {e}")
            time.sleep(wait)


def main():
    with open(DATA_PATH, encoding="utf-8") as f:
        data = json.load(f)

    cuisine = data["restaurant"].get("cuisine", "Chinese")
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)

    food_items = []
    for section in data["sections"]:
        if section["category"] != "food":
            continue
        for item in section["items"]:
            food_items.append(item)

    print(f"Generating images for {len(food_items)} food items...")
    print(f"Output: {IMAGES_DIR}")

    generated = 0
    skipped = 0
    failed = 0

    for i, item in enumerate(food_items):
        code = item["code"]
        output_path = IMAGES_DIR / f"{code}.jpg"

        if output_path.exists():
            skipped += 1
            continue

        name = item["name"]
        name_secondary = item.get("name_secondary", "")
        description = item.get("description", "")
        display_name, desc = prepare_for_image_gen(name, name_secondary, description)

        print(f"  [{i+1}/{len(food_items)}] {code}: {display_name}...", end=" ", flush=True)

        try:
            success = call_with_retry(generate_image, display_name, desc, output_path, cuisine)
            if success:
                generated += 1
                print("OK")
            else:
                failed += 1
                print("NO IMAGE IN RESPONSE")
        except Exception as e:
            failed += 1
            print(f"FAILED: {e}")

        # Rate limit: ~15 requests/min for image generation
        if i < len(food_items) - 1:
            time.sleep(4)

    print(f"\nDone: {generated} generated, {skipped} skipped (existing), {failed} failed")


if __name__ == "__main__":
    main()
