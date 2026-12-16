@echo off
setlocal
chcp 65001 >nul
title Artboards 2 AE - remover
set "UPIA=%CommonProgramFiles%\Adobe\Adobe Desktop Common\RemoteComponents\UPI\UnifiedPluginInstallerAgent\UnifiedPluginInstallerAgent.exe"
echo.
if not exist "%UPIA%" (
  echo   Nao encontrei o instalador de plugins da Adobe. Remova pelo Creative Cloud: Stock e Marketplace ^> Plugins.
  goto :end
)
tasklist /fi "imagename eq Photoshop.exe" | find /i "Photoshop.exe" >nul && (
  echo   Feche o Photoshop antes de remover e rode este arquivo de novo.
  goto :end
)
set "LOG=%TEMP%\artboards2ae-remove.log"
set /a TRY=1
:try
echo   Tentativa %TRY% de 3. Pode levar ate 5 minutos se o Creative Cloud demorar a responder.
"%UPIA%" /remove "Artboards 2 AE" > "%LOG%" 2>&1
type "%LOG%"
findstr /i /c:"Removal Successful" "%LOG%" >nul && (
  echo   Artboards 2 AE removido.
  goto :end
)
set /a TRY+=1
if %TRY% leq 3 goto :try
echo   Nao foi possivel remover. Abra o Creative Cloud e remova por la.
:end
echo.
pause
