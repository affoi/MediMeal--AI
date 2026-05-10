import os
from typing import Dict, Any
try:
    from google import genai
except Exception:
    genai = None

class AIService:
    def __init__(self):
        api_key = os.getenv("GOOGLE_API_KEY")

        if api_key and genai is not None:
            self.client = genai.Client(api_key=api_key)
            self.model_name = "gemini-1.5-flash"
            self.enabled = True
        else:
            if api_key and genai is None:
                print("[MediMeal AI] google-genai package not installed, using fallback explanation")
            self.enabled = False

    async def generate_explanation(self, data: Dict[str, Any], language: str = "English") -> str:
        if not self.enabled:
            return data['explanation']

        prompt = f"""
        As a professional medical assistant, explain the following food-drug interaction in a simple and safe way.

        Medicine: {data['medicine']} ({data['generic_name']})
        Food: {data['food_item']}
        Risk Level: {data['risk_level']}
        Technical Reason: {data['explanation']}
        Side Effects: {', '.join(data['side_effects'])}

        Language: {language}
        """

        try:
            response = self.client.models.generate_content(
                model=self.model_name,
                contents=prompt
            )
            return response.text.strip()
        except Exception as e:
            print(f"AI Error: {e}")
            return data['explanation']

    async def translate_response(self, response_dict: Dict[str, Any], target_lang: str) -> Dict[str, Any]:
        return response_dict