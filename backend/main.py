from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.services.interaction_service import InteractionService
from backend.services.ai_service import AIService
from backend.services.vision_service import VisionService
from backend.services.voice_service import VoiceService
from backend.models.schemas import *
import os
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="MediMeal AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

kb_path = os.path.join(os.path.dirname(__file__), "data", "knowledge_base.json")

interaction_service = InteractionService(kb_path)
ai_service = AIService()
vision_service = VisionService()
voice_service = VoiceService()

@app.get("/")
def root():
    return {"status": "Backend Running"}

# ✅ MAIN INTERACTION
@app.post("/check-interaction")
async def check_interaction(request: InteractionRequest):
    result = interaction_service.check_interaction(
        request.medicine_name,
        request.food_item,
        request.health_condition
    )

    if ai_service.enabled:
        result['explanation'] = await ai_service.generate_explanation(result)

    return result

# ✅ FIXED PRESCRIPTION API
@app.post("/scan-prescription")
async def scan_prescription(request: PrescriptionScanRequest):
    result = await vision_service.scan_prescription(
        request.image_b64,
        mime_type=request.mime_type,
    )

    # EXPECTED RETURN FIX
    return result

# ✅ VOICE PARSE
@app.post("/parse-voice-query")
async def parse_voice_query(request: VoiceQueryRequest):
    result = await voice_service.parse_query(request.audio_text)
    return result