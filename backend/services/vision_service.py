import os
import base64
import json
import re
from google import genai
from google.genai import types

class VisionService:
    def __init__(self):
        api_key = os.getenv("GOOGLE_API_KEY")

        if api_key:
            self.client = genai.Client(api_key=api_key)
            self.model_name = "gemini-1.5-flash"
            self.enabled = True
        else:
            self.enabled = False

    async def scan_prescription(self, image_b64: str):
        try:
            # ❌ If API key not set → fallback
            if not self.enabled:
                return {
                    "detected_medicines": ["Unknown"]
                }

            # Decode image
            image_bytes = base64.b64decode(image_b64)

            # Prompt for Gemini
            prompt = """
            Extract medicine names from this prescription image.
            Return ONLY JSON in this format:
            {"medicines": ["medicine1", "medicine2"]}
            """

            # Call Gemini
            response = self.client.models.generate_content(
                model=self.model_name,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"),
                    prompt
                ]
            )

            raw = response.text.strip()
            print("OCR RAW:", raw)

            # 🧠 Clean JSON if model adds text
            match = re.search(r"\{.*\}", raw, re.DOTALL)
            clean = match.group(0) if match else raw

            # Parse JSON
            try:
                parsed = json.loads(clean)
                meds = parsed.get("medicines", [])
            except Exception as e:
                print("JSON parse failed:", e)
                meds = []

            # 🔁 Fallback detection (very important)
            if not meds:
                text = raw.lower()
                known = [
                    "amoxicillin",
                    "paracetamol",
                    "pantoprazole",
                    "cetirizine",
                    "ibuprofen",
                    "warfarin"
                ]
                meds = [drug.capitalize() for drug in known if drug in text]

            # 🚨 FINAL RETURN (IMPORTANT FIX)
            return {
                "detected_medicines": meds if meds else ["Unknown"]
            }

        except Exception as e:
            print("Vision error:", e)
            return {
                "detected_medicines": ["Unknown"]
            }