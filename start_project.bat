@echo off
TITLE LiveKit Private Meeting Suite

echo -------------------------------------------------------
echo [1/2] Starting Private LiveKit Server...
echo -------------------------------------------------------
:: Check if the executable exists
if not exist "livekit-server.exe" (
    echo WARNING: livekit-server.exe not found in this folder.
    echo Please download it and place it here first!
    echo Download: https://github.com/livekit/livekit/releases
    pause
    exit
)

:: Start LiveKit Server in a new window
start "LiveKit-Server" cmd /c "livekit-server.exe --dev --keys "{\"my-local-key\": \"my-local-secret\"}""

echo -------------------------------------------------------
echo [2/2] Starting Node.js Backend API...
echo -------------------------------------------------------
cd backend
:: Start Backend in a new window
start "Backend-API" cmd /c "npm start"

echo -------------------------------------------------------
echo ALL SYSTEMS GO!
echo -------------------------------------------------------
echo.
echo 1. Private Media Server: ws://localhost:7880
echo 2. Backend API Server:  http://localhost:3100
echo 3. Frontend UI:         http://localhost:4200 (if running npm start)
echo.
echo Keep these windows open while testing.
echo -------------------------------------------------------
pause
