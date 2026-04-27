from pydantic import BaseModel, Field
from typing import List, Optional, Dict

class InteractionRequest(BaseModel):
    medicine_name: str
    food_item: str
    health_condition: Optional[str] = "General"
    language: Optional[str] = "English"

class InteractionResponse(BaseModel):
    medicine: str
    generic_name: str
    food_item: str
    risk_level: str
    safety_score: int
    explanation: str
    side_effects: List[str]
    timing_recommendation: str
    safer_alternatives: List[str]
    emergency_alert: Optional[str] = None
    health_condition_impact: Optional[str] = None
    disclaimer: str = "This is a preventive healthcare assistant and does not replace professional medical consultation."

class PrescriptionScanRequest(BaseModel):
    image_b64: str  # Base64 encoded image or URL

class PrescriptionScanResponse(BaseModel):
    extracted_medicines: List[str]
    confidence_score: float

class VoiceQueryRequest(BaseModel):
    audio_text: str

class VoiceQueryResponse(BaseModel):
    medicine: Optional[str]
    food: Optional[str]
    original_query: str
