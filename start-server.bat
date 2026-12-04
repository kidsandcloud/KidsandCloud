@echo off
title KidsandCloud Runner
echo ====================================================================
echo   🍱 KidsandCloud - FULL APPLICATION LAUNCHER
echo ====================================================================

rem 1. Check if Spring Boot Backend is already running on port 8080
netstat -ano | findstr :8080 | findstr LISTENING >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Backend server is already running on port 8080.
) else (
    echo [..] Launching Spring Boot Backend on port 8080...
    start "KidsandCloud Backend (:8080)" /D "%~dp0backend" cmd /k "mvn spring-boot:run"
    echo [..] Waiting for backend to initialize...
    timeout /t 5 /nobreak >nul
)

rem 2. Launch Frontend HTTP Server on port 5050
echo [OK] Starting Frontend server on http://localhost:5050/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
