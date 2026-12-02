@echo off
chcp 65001 >nul
title Skrydis po pasauli
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serveris.ps1"
if errorlevel 1 pause
