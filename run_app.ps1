# Start MediMeal AI Application

Write-Host "Starting MediMeal AI Backend..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\.venv\Scripts\activate; python -m uvicorn backend.main:app --reload"

Write-Host "Starting MediMeal AI Frontend..." -ForegroundColor Green
Set-Location frontend
npm run dev
