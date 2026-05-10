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
    summary: str = ""
    confidence_score: int = 0
    interaction_type: str = "No Significant Interaction"
    why_this_matters: str = ""
    quick_actions: List[str] = []
    dynamic_emergency_message: Optional[str] = None
    safety_score_meaning: Dict[str, str] = {}
    timing_visual: str = ""
    personalization_note: str = "Risk may vary based on age, dosage, and medical history."
    source_hint: str = "Based on clinical pharmacology guidelines and standard drug-food interaction data."

class PrescriptionScanRequest(BaseModel):
    image_b64: str  # Base64 encoded image or URL
    mime_type: Optional[str] = None  # e.g. image/png — improves OCR when set

class PrescriptionScanResponse(BaseModel):
    extracted_medicines: List[str]
    confidence_score: float

class VoiceQueryRequest(BaseModel):
    audio_text: str

class VoiceQueryResponse(BaseModel):
    medicine: Optional[str]
    food: Optional[str]
    original_query: str
