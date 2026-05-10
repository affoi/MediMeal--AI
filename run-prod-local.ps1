# Single-URL local production test: build SPA into frontend/dist, run FastAPI on port 8080
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "Building frontend into frontend/dist..." -ForegroundColor Cyan
Push-Location frontend
npm ci
npm run build
Pop-Location

if (-not (Test-Path "frontend/dist/index.html")) {
    Write-Error "Build failed: frontend/dist/index.html missing"
}

# Match GCP (single-origin SPA; OCR/voice unaffected)
$env:ENV = "production"
Write-Host "Starting server at http://127.0.0.1:8080 (API + SPA)" -ForegroundColor Green
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8080
