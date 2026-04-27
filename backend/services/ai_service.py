import os
from typing import Dict, Any
import google.generativeai as genai

class AIService:
    def __init__(self):
        api_key = os.getenv("GOOGLE_API_KEY")
        if api_key:
            genai.configure(api_key=api_key)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
            self.enabled = True
        else:
            self.enabled = False

    async def generate_explanation(self, data: Dict[str, Any], language: str = "English") -> str:
        if not self.enabled:
            return data['explanation'] # Fallback to KB explanation

        prompt = f"""
        As a professional medical assistant, explain the following food-drug interaction in a human-friendly, simple, and safe way.
        
        Medicine: {data['medicine']} ({data['generic_name']})
        Food: {data['food_item']}
        Risk Level: {data['risk_level']}
        Technical Reason: {data['explanation']}
        Side Effects: {', '.join(data['side_effects'])}
        
        Language: {language}
        
        Requirements:
        1. Keep it simple for a non-medical user.
        2. Be empathetic but firm about safety.
        3. Use a clear structure.
        4. If the risk is high, emphasize the danger.
        5. Use only the language requested.
        """
        
        try:
            response = self.model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            print(f"AI Generation Error: {e}")
            return data['explanation']

    async def translate_response(self, response_dict: Dict[str, Any], target_lang: str) -> Dict[str, Any]:
        if target_lang.lower() == "english" or not self.enabled:
            return response_dict
            
        # Structure for translation (Mocked if no API key)
        # In production, we would translate explanation, timing, etc.
        return response_dict # Placeholder for actual translation logic
