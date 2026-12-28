@echo off
cd /d "%~dp0backend"
if exist "venv\Scripts\python.exe" (
    echo Starting MediCore HMS Backend using virtual environment...
    "venv\Scripts\python.exe" manage.py runserver
) else (
    echo [ERROR] backend\venv not found. Create it with: python -m venv venv
    pause
)
