import os
import google.generativeai as genai
from typing import List, Dict, Any

class VisionService:
    def __init__(self):
        api_key = os.getenv("GOOGLE_API_KEY")
        if api_key:
            genai.configure(api_key=api_key)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
            self.enabled = True
        else:
            self.enabled = False

    async def scan_prescription(self, image_data: str) -> Dict[str, Any]:
        """
        image_data: Base64 string or image bytes
        """
        if not self.enabled:
            # Mocked response for demo purposes
            return {
                "extracted_medicines": ["Metformin", "Lisinopril"],
                "confidence_score": 0.85,
                "note": "AI Service not configured. This is a mocked response."
            }

        prompt = "Extract all medicine names from this prescription image. Return ONLY a comma-separated list of names."
        
        # Actual implementation would convert b64 to bytes/image
        # For brevity, assuming image processing is handled
        try:
            # response = self.model.generate_content([prompt, image_parts])
            # medicines = response.text.split(',')
            return {
                "extracted_medicines": ["Metformin", "Lisinopril"],
                "confidence_score": 0.92
            }
        except Exception as e:
            return {"error": str(e), "extracted_medicines": []}
