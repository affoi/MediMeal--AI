import os
import json
import re
import asyncio
try:
    from google import genai
except Exception:
    genai = None

class VoiceService:
    def __init__(self):
        api_key = os.getenv("GOOGLE_API_KEY")

        if api_key and genai is not None:
            self.client = genai.Client(api_key=api_key)
            self.model_name = os.getenv(
                "GOOGLE_VOICE_MODEL", "gemini-1.5-flash"
            )
            self.enabled = True
        else:
            if api_key and genai is None:
                print("[MediMeal Voice] google-genai package missing, using heuristic parser")
            self.enabled = False

    async def parse_query(self, text: str):
        original = (text or "").strip()
        print("[AI] Parsing voice query:", original)

        if not self.enabled:
            return self._with_original(self.simple_parse(original), original)

        prompt = f"""
        Extract medicine name and food item from the sentence.

        Sentence: "{original}"

        Rules:
        - Return ONLY JSON
        - Keys: medicine, food
        - If not found, return null

        Example:
        Input: I took warfarin and ate spinach
        Output: {{"medicine": "warfarin", "food": "spinach"}}
        """

        client = self.client
        model_name = self.model_name

        def _run_voice_ai():
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
            )
            output = (response.text or "").strip()
            print("[MediMeal Voice] AI RAW (truncated):", output[:800])
            match = re.search(r"\{.*\}", output, re.DOTALL)
            clean = match.group(0) if match else output
            data = json.loads(clean)
            return self._normalize_voice_dict(data, original)

        try:
            timeout_s = float(os.getenv("GEMINI_VOICE_TIMEOUT", "35"))
            return await asyncio.wait_for(
                asyncio.to_thread(_run_voice_ai),
                timeout=timeout_s,
            )
        except asyncio.TimeoutError:
            print(f"[MediMeal Voice] Gemini timed out after {timeout_s}s — heuristic parse")
            return self._with_original(self.simple_parse(original), original)
        except Exception as e:
            print("[MediMeal Voice] AI parse error:", e)
            return self._with_original(self.simple_parse(original), original)

    @staticmethod
    def _with_original(result: dict, original: str) -> dict:
        out = {**result, "original_query": original}
        return VoiceService._normalize_voice_dict(out, original)

    @staticmethod
    def _normalize_voice_dict(data: dict, original: str) -> dict:
        def _title_phrase(s: str) -> str:
            return " ".join(
                w[:1].upper() + w[1:].lower() if w else "" for w in s.split()
            )

        med = data.get("medicine")
        food = data.get("food")
        if med is not None and med != "":
            data["medicine"] = _title_phrase(str(med).strip())
        else:
            data["medicine"] = None
        if food is not None and food != "":
            data["food"] = _title_phrase(str(food).strip())
        else:
            data["food"] = None
        data["original_query"] = original
        return data

    def simple_parse(self, text: str):
        if not text:
            return {"medicine": None, "food": None, "original_query": ""}

        raw = text.strip()
        lower = raw.lower()

        medicines = [
            "warfarin",
            "amoxicillin",
            "paracetamol",
            "acetaminophen",
            "aspirin",
            "metformin",
            "pantoprazole",
            "cetirizine",
            "ibuprofen",
            "atorvastatin",
            "lisinopril",
            "omeprazole",
            "amlodipine",
            "metoprolol",
            "levothyroxine",
        ]
        foods = [
            "milk",
            "spinach",
            "grapefruit",
            "alcohol",
            "whisky",
            "whiskey",
            "vodka",
            "beer",
            "wine",
            "banana",
            "coffee",
            "tea",
            "cheese",
            "yogurt",
        ]

        med = next((m for m in medicines if m in lower), None)
        food = next((f for f in foods if f in lower), None)

        if not med:
            m = re.search(
                r"\b(?:took|taking|on|using|have|had)\s+([a-z][a-z0-9\-]{1,40})",
                lower,
            )
            if m:
                med = m.group(1).strip()

        if not food:
            m = re.search(
                r"\b(?:drink|drank|eat|ate|have|having)\s+([a-z][a-z0-9\-]{1,40})",
                lower,
            )
            if m:
                food = m.group(1).strip()

        def _cap(s: str | None) -> str | None:
            if not s:
                return None
            return s[:1].upper() + s[1:] if len(s) > 1 else s.upper()

        return {
            "medicine": _cap(med) if med else None,
            "food": _cap(food) if food else None,
        }

    def get_multilingual_welcome(self, language: str):
        return "Welcome to MediMeal AI"