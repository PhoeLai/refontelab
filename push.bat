@echo off
cd /d "%~dp0"
echo Synchronisation avec GitHub...
git add .
git status --short
git commit -m "sync: mise a jour automatique %date% %time%"
git push origin main
echo.
echo Done !
pause
