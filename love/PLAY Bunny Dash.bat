@echo off
rem Starts the camera helper (in its own window) and the game.
cd /d "%~dp0"
start "Bunny Dash camera" /min cmd /c "camera-helper\start-camera.bat"
start "" BunnyDash.exe
