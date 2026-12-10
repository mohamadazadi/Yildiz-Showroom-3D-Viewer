@echo off
title Yildiz Showroom 3D Viewer
cd /d "%~dp0"
echo.
echo  Starting Yildiz Showroom 3D Viewer...
echo  Keep this window open while you view the room.
echo  Close this window to stop.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-Showroom-Server.ps1"
pause
