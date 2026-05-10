import os
import json
import re
from google import genai

class VoiceService:
    def __init__(self):
        api_key = os.getenv("GOOGLE_API_KEY")

        if api_key:
            self.client = genai.Client(api_key=api_key)
            self.model_name = "gemini-1.5-flash"
            self.enabled = True
        else:
            self.enabled = False

    async def parse_query(self, text: str):
        print("[AI] Parsing voice query:", text)

        if not self.enabled:
            # fallback simple parsing
            return self.simple_parse(text)

        prompt = f"""
        Extract medicine name and food item from the sentence.

        Sentence: "{text}"

        Rules:
        - Return ONLY JSON
        - Keys: medicine, food
        - If not found, return null

        Example:
        Input: I took warfarin and ate spinach
        Output: {{"medicine": "warfarin", "food": "spinach"}}
        """

        try:
            response = self.client.models.generate_content(
                model=self.model_name,
                contents=prompt
            )
            output = response.text.strip()

            print("AI RAW:", output)

            match = re.search(r"\{.*\}", output, re.DOTALL)
            clean = match.group(0) if match else output

            return json.loads(clean)

        except Exception as e:
            print("AI parse error:", e)
            return self.simple_parse(text)

    def simple_parse(self, text: str):
        if not text:
            return {"medicine": None, "food": None}
            
        text = text.lower()

        medicines = ["warfarin", "amoxicillin", "paracetamol", "metformin", "pantoprazole", "cetirizine", "ibuprofen"]
        foods = ["milk", "spinach", "grapefruit", "alcohol", "banana"]

        med = next((m for m in medicines if m in text), None)
        food = next((f for f in foods if f in text), None)

        return {
            "medicine": med,
            "food": food
        }

    def get_multilingual_welcome(self, language: str):
        return "Welcome to MediMeal AI"