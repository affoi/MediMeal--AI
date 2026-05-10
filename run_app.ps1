# Development (two terminals): Vite dev server + uvicorn API (/api proxied to FastAPI).

Write-Host "Starting MediMeal AI Backend..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\.venv\Scripts\activate; python -m uvicorn backend.main:app --reload"

Write-Host "Starting MediMeal AI Frontend..." -ForegroundColor Green
Write-Host "Single-port prod smoke-test:" -ForegroundColor Yellow -BackgroundColor DarkGray
Write-Host "  .\run-prod-local.ps1"
Write-Host ""
Set-Location frontend
npm run dev
