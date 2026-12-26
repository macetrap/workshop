@echo off
setlocal
cd /d "%~dp0"
title Workshop AI - keep this open
echo Starting Redliner Studio with your installed Ollama model...
echo Keep this window open while you edit. Press Ctrl+C to stop.
node "%~dp0workshop-ai.mjs" ollama auto --open
if errorlevel 1 (
  echo Check that Node.js 20+ is installed and Ollama is running.
  pause
)
endlocal
