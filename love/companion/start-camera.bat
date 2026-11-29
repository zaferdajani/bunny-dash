@echo off
rem Bunny Dash camera helper. First run installs MediaPipe (needs Python 3.10-3.12 from python.org, "Add to PATH" ticked).
cd /d "%~dp0"
if not exist venv (
  echo Setting up the camera helper - this happens only once...
  py -3 -m venv venv || python -m venv venv
  venv\Scripts\python -m pip install --upgrade pip
  venv\Scripts\python -m pip install mediapipe opencv-python
)
venv\Scripts\python pose_server.py %*
pause
