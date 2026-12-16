@echo off
setlocal
chcp 65001 >nul
title Artboards 2 AE - instalar
rem Installs the .ccx next to this file with Adobe's own installer agent (UPIA).
set "UPIA=%CommonProgramFiles%\Adobe\Adobe Desktop Common\RemoteComponents\UPI\UnifiedPluginInstallerAgent\UnifiedPluginInstallerAgent.exe"
set "CCX="
for %%F in ("%~dp0Artboards-2-AE-*.ccx") do set "CCX=%%~fF"

echo.
echo   Artboards 2 AE - instalador para Windows
echo   ----------------------------------------
echo.
if not defined CCX (
  echo   Nao encontrei o arquivo .ccx nesta pasta. Extraia o ZIP inteiro e tente de novo.
  goto :end
)
if not exist "%UPIA%" (
  echo   Nao encontrei o instalador de plugins da Adobe.
  echo   Instale ou atualize o Creative Cloud e tente de novo.
  goto :end
)
tasklist /fi "imagename eq Photoshop.exe" | find /i "Photoshop.exe" >nul && (
  echo   Feche o Photoshop antes de instalar e rode este arquivo de novo.
  goto :end
)
rem The agent hands the request to the Creative Cloud app, so start it first.
tasklist /fi "imagename eq Creative Cloud.exe" | find /i "Creative Cloud.exe" >nul || (
  echo   Abrindo o Creative Cloud. Isso pode levar alguns segundos...
  if exist "%ProgramFiles%\Adobe\Adobe Creative Cloud\ACC\Creative Cloud.exe" start "" "%ProgramFiles%\Adobe\Adobe Creative Cloud\ACC\Creative Cloud.exe"
  ping -n 21 127.0.0.1 >nul
)
echo   Instalando %CCX% ...
echo.
rem The agent exits with 0 even when it fails, so read its message instead.
rem Status -642 is a timeout: Creative Cloud did not answer. Trying again usually works.
set "LOG=%TEMP%\artboards2ae-install.log"
set /a TRY=1
:try
echo   Tentativa %TRY% de 3. Pode levar ate 5 minutos se o Creative Cloud demorar a responder.
"%UPIA%" /install "%CCX%" > "%LOG%" 2>&1
type "%LOG%"
findstr /i /c:"Installation Successful" "%LOG%" >nul && goto :ok
set /a TRY+=1
if %TRY% leq 3 goto :try
goto :fail

:ok
echo.
echo   Pronto. Abra o Photoshop e va em Plugins ^> Artboards 2 AE.
goto :end

:fail
echo.
echo   A instalacao falhou. Feche e abra o Creative Cloud, confira se sua conta esta
echo   conectada e rode este arquivo de novo. Outra opcao: de dois cliques no .ccx.

:end
echo.
pause
