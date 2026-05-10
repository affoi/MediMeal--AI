import os
import base64
import json
import re
import asyncio
try:
    from google import genai
    from google.genai import types
except Exception:
    genai = None
    types = None


class VisionService:
    def __init__(self):
        api_key = os.getenv("GOOGLE_API_KEY")

        if api_key and genai is not None:
            self.client = genai.Client(api_key=api_key)
            self.model_name = "gemini-1.5-flash"
            self.enabled = True
        else:
            if api_key and genai is None:
                print("[MediMeal OCR] google-genai package missing, Gemini OCR disabled")
            self.enabled = False

    @staticmethod
    def _detect_mime_from_bytes(image_bytes: bytes) -> str:
        if len(image_bytes) >= 8 and image_bytes[:8] == b"\x89PNG\r\n\x1a\n":
            return "image/png"
        if len(image_bytes) >= 3 and image_bytes[:3] == b"\xff\xd8\xff":
            return "image/jpeg"
        if len(image_bytes) >= 6 and image_bytes[:6] in (b"GIF87a", b"GIF89a"):
            return "image/gif"
        if (
            len(image_bytes) >= 12
            and image_bytes[:4] == b"RIFF"
            and image_bytes[8:12] == b"WEBP"
        ):
            return "image/webp"
        return "image/jpeg"

    async def scan_prescription(self, image_b64: str, mime_type: str | None = None):
        try:
            if not self.enabled:
                print("[MediMeal OCR] Vision disabled — no GOOGLE_API_KEY")
                return {"detected_medicines": ["Unknown"], "raw_model_text": ""}

            raw_b64 = (image_b64 or "").strip()
            if "base64," in raw_b64:
                raw_b64 = raw_b64.split("base64,", 1)[-1]

            try:
                image_bytes = base64.b64decode(raw_b64, validate=False)
            except Exception as dec_err:
                print("[MediMeal OCR] base64 decode error:", dec_err)
                return {"detected_medicines": ["Unknown"], "raw_model_text": ""}

            resolved_mime = (mime_type or "").strip().lower()
            if not resolved_mime or resolved_mime not in (
                "image/png",
                "image/jpeg",
                "image/webp",
                "image/gif",
            ):
                resolved_mime = self._detect_mime_from_bytes(image_bytes)

            prompt = """
            Extract medicine names from this prescription image.
            Return ONLY JSON in this format:
            {"medicines": ["medicine1", "medicine2"]}
            """

            known = [
                "amoxicillin",
                "paracetamol",
                "pantoprazole",
                "cetirizine",
                "ibuprofen",
                "warfarin",
            ]

            client = self.client
            model_name = self.model_name

            def _run_gemini_sync() -> dict:
                response = client.models.generate_content(
                    model=model_name,
                    contents=[
                        types.Part.from_bytes(
                            data=image_bytes,
                            mime_type=resolved_mime,
                        ),
                        prompt,
                    ],
                )
                raw = (response.text or "").strip()
                print("[MediMeal OCR] OCR RAW (truncated):", raw[:600])

                match = re.search(r"\{.*\}", raw, re.DOTALL)
                clean = match.group(0) if match else raw

                meds: list = []
                try:
                    parsed = json.loads(clean)
                    meds = parsed.get("medicines", [])
                except Exception as parse_exc:
                    print("[MediMeal OCR] JSON parse failed:", parse_exc)

                if not meds:
                    text_low = raw.lower()
                    meds = [d.capitalize() for d in known if d in text_low]

                return {
                    "detected_medicines": meds if meds else ["Unknown"],
                    "raw_model_text": raw[:1600],
                }

            timeout_s = float(os.getenv("GEMINI_VISION_TIMEOUT", "65"))

            try:
                print("[MediMeal OCR] Starting Gemini OCR (worker thread)")
                result = await asyncio.wait_for(
                    asyncio.to_thread(_run_gemini_sync),
                    timeout=timeout_s,
                )
                print(
                    "[MediMeal OCR] Completed:",
                    result.get("detected_medicines"),
                )
                return result
            except asyncio.TimeoutError:
                print(f"[MediMeal OCR] Gemini timed out after {timeout_s}s")
                return {
                    "detected_medicines": ["Unknown"],
                    "raw_model_text": "",
                    "scan_error": "timeout",
                }

        except Exception as e:
            print("[MediMeal OCR] Vision error:", e)
            return {"detected_medicines": ["Unknown"], "raw_model_text": ""}
