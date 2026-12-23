@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 22.18 ou posterior para iniciar o jogo.
  pause
  exit /b 1
)
if not exist "node_modules\ws" goto install
if not exist "node_modules\qrcode" goto install
if not exist "node_modules\vite" goto install
goto ready
:install
echo Instalando as dependencias...
call npm install
if errorlevel 1 (
  pause
  exit /b 1
)
:ready
if not exist "dist\controle.html" (
  echo Gerando o jogo...
  call npm run build
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo.
echo CLASSICO / FIVE - ANDROID POR USB
echo Conecte o celular por cabo e habilite a Depuracao USB no Android.
echo Aceite a autorizacao na tela do celular.
echo O controle abrira automaticamente no navegador do Android.
echo.
call npm run controller:usb -- --open
pause
