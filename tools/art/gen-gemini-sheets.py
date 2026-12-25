#!/usr/bin/env python3
"""
Batch 4K 3x3 Glossy 2D Anime Card Sheet Generator for Weiss Forge via Gemini Nano Banana 3.
Generates 9 cards per API call (zero local GPU contention!).
"""
import base64
import concurrent.futures
import json
import os
import sys
import time
from pathlib import Path
from google import genai

REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_PATH = REPO_ROOT / ".env"
PLAN_PATH = REPO_ROOT / "art" / "audition" / "gemini" / "sheets-plan.json"


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ[k.strip()] = v.strip().strip('"').strip("'")


def build_sheet_prompt(sheet: dict) -> str:
    cards = sheet["cards"]
    is_climax = sheet["kind"] == "climax"
    ratio_word = "4:3 horizontal widescreen" if is_climax else "3:4 vertical portrait"

    style_note = (
        "Unified art style across all 9 panels: polished vibrant 2D Japanese anime collector key-visual illustration, "
        "razor-clean tapered ink lineart, rich multi-step glossy cel shading, expressive jewel-like anime eyes, "
        "dynamic theatrical stage lighting, vivid saturated colors, pure 2D hand-drawn Japanese anime aesthetic, "
        "wordless and untitled."
    )

    lines = [
        f"An exact, rigid, edge-to-edge 3 columns by 3 rows (3x3) grid sheet containing 9 completely separate, "
        f"independent {ratio_word} rectangular 2D Japanese anime collector illustrations, separated strictly by razor-thin "
        f"uniform solid black (#000000) straight grid divider lines (4 pixels wide) with zero outer margin, zero padding, "
        f"zero borders, zero rounded corners, wordless and untitled. Every single one of the 9 panels is an exact equal "
        f"one-third width by one-third height rectangle filled edge-to-edge with its own distinct character, scene, and lighting.",
        "",
        style_note,
        "",
        "Exact 9 panels (left-to-right, top-to-bottom):",
    ]

    for idx in range(9):
        row = idx // 3 + 1
        col = idx % 3 + 1
        if idx < len(cards):
            c = cards[idx]
            lines.append(f"Row {row} Column {col}: {c['subject']}.")
        else:
            lines.append(f"Row {row} Column {col}: Solid uniform flat pitch-black (#000000) empty panel.")

    return "\n".join(lines)


def generate_sheet(sheet: dict, force: bool = False) -> dict:
    out_path = REPO_ROOT / sheet["file"]
    if out_path.exists() and out_path.stat().st_size > 200_000 and not force:
        return {"id": sheet["id"], "status": "cached", "path": str(out_path)}

    prompt = build_sheet_prompt(sheet)
    client = genai.Client(http_options={"api_version": "v1beta", "timeout": 300_000})

    last_err = None
    for attempt in range(1, 5):
        t0 = time.time()
        try:
            interaction = client.interactions.create(
                model="gemini-nano-banana-3",
                input=prompt,
                response_modalities=["image"],
                generation_config={"thinking_level": "medium"},
                response_format={
                    "type": "image",
                    "aspect_ratio": sheet["aspect"],
                    "image_size": "4K",
                    "mime_type": "image/png",
                },
            )
            img = interaction.output_image
            if not img or not img.data:
                raise RuntimeError(f"No image returned (status={getattr(interaction, 'status', '?')})")
            raw = base64.b64decode(img.data)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_bytes(raw)
            elapsed = time.time() - t0
            return {
                "id": sheet["id"],
                "status": "generated",
                "elapsed": round(elapsed, 1),
                "bytes": len(raw),
                "path": str(out_path),
            }
        except Exception as e:
            last_err = f"{type(e).__name__}: {e}"
            wait_s = min(30, 6 * attempt)
            print(f"[{sheet['id']}] attempt {attempt} error: {last_err} — retrying in {wait_s}s", flush=True)
            time.sleep(wait_s)

    return {"id": sheet["id"], "status": "failed", "error": last_err}


def main():
    load_env(ENV_PATH)
    if not os.environ.get("GEMINI_API_KEY"):
        print("Missing GEMINI_API_KEY in .env", file=sys.stderr)
        sys.exit(1)

    args = sys.argv[1:]
    force = "--force" in args
    only_id = args[args.index("--only") + 1] if "--only" in args else None
    workers = int(args[args.index("--workers") + 1]) if "--workers" in args else 4

    plan = json.loads(PLAN_PATH.read_text(encoding="utf-8"))
    targets = plan["sheets"]
    if only_id:
        targets = [s for s in targets if s["id"] == only_id]

    print(f"Generating {len(targets)} 4K 3x3 sheets with {workers} parallel workers...", flush=True)
    t_start = time.time()
    failed = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        futs = {ex.submit(generate_sheet, s, force): s for s in targets}
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            if res["status"] == "failed":
                failed.append(res)
                print(f"[FAIL] {res['id']}: {res['error']}", flush=True)
            elif res["status"] == "cached":
                print(f"[CACHED] {res['id']}", flush=True)
            else:
                print(f"[OK] {res['id']} ({res['elapsed']}s, {res['bytes'] // 1024} KB)", flush=True)

    print(f"Finished in {time.time() - t_start:.1f}s ({len(targets) - len(failed)}/{len(targets)} OK).", flush=True)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
