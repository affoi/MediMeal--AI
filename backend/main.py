"""MediMeal AI FastAPI application.

API routes live under `/api`. In production, the React SPA is served from
`frontend/dist/` on the same host (single origin).
"""

from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

import os

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.services.interaction_service import InteractionService
from backend.services.ai_service import AIService
from backend.services.vision_service import VisionService
from backend.services.voice_service import VoiceService
from backend.models.schemas import (
    InteractionRequest,
    PrescriptionScanRequest,
    VoiceQueryRequest,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIST_DIR = PROJECT_ROOT / "frontend" / "dist"
LEGACY_STATIC_DIR = Path(__file__).resolve().parent / "static"


def _cors_allow_origins() -> list[str]:
    """Expose production-friendly CORS defaults; avoids hardcoding GCP URLs."""
    raw = os.getenv("CORS_ORIGINS", "").strip()
    if raw:
        return [o.strip() for o in raw.split(",") if o.strip()]
    if os.getenv("ENV", "").lower() in ("production", "prod"):
        return ["*"]
    # Development: separate Vite origin + unified local prod
    dev = (
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5175",
        "http://127.0.0.1:8080",
        "http://localhost:8080",
    )
    return list(dev)


interaction_service = InteractionService(
    kb_path=os.path.join(os.path.dirname(__file__), "data", "knowledge_base.json")
)
ai_service = AIService()
vision_service = VisionService()
voice_service = VoiceService()


api_router = APIRouter(prefix="/api")


@api_router.get("/health")
def api_health():
    return {"status": "ok", "service": "medimeal-ai-api"}


@api_router.post("/check-interaction")
async def check_interaction(request: InteractionRequest):
    result = interaction_service.check_interaction(
        request.medicine_name,
        request.food_item,
        request.health_condition,
    )

    if ai_service.enabled:
        result["explanation"] = await ai_service.generate_explanation(result)

    return result


@api_router.post("/scan-prescription")
async def scan_prescription(request: PrescriptionScanRequest):
    result = await vision_service.scan_prescription(
        request.image_b64,
        mime_type=request.mime_type,
    )
    return result


@api_router.post("/parse-voice-query")
async def parse_voice_query(request: VoiceQueryRequest):
    result = await voice_service.parse_query(request.audio_text)
    return result


def create_app() -> FastAPI:
    app = FastAPI(title="MediMeal AI API")

    cors_allow = _cors_allow_origins()
    # Cannot combine allow_credentials=True with wildcard origins per browser rules.
    allow_credentials = "*" not in cors_allow

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_allow,
        allow_credentials=allow_credentials,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router)

    # Prefer `frontend/dist` for single-URL Cloud Run deploys.
    # Keep legacy fallback to `backend/static` so older local setups still work.
    static_dir = FRONTEND_DIST_DIR
    if not (static_dir.is_dir() and any(static_dir.iterdir())):
        static_dir = LEGACY_STATIC_DIR
    static_ready = static_dir.is_dir() and any(static_dir.iterdir())

    if static_ready:

        app.mount(
            "/",
            StaticFiles(directory=str(static_dir), html=True),
            name="spa",
        )
    else:

        @app.get("/")
        def dev_root():
            return {
                "status": "API only — SPA not built",
                "hint": "Run `npm run build` in `frontend` so `frontend/dist` exists, then restart backend.",
                "health": "/api/health",
            }

    return app


app = create_app()
