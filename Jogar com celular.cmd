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
  echo Gerando a versao com controle pelo celular...
  call npm run build
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo.
echo CLASSICO / FIVE - CONTROLE NO CELULAR
echo Conecte o computador e o celular a mesma rede.
echo Escaneie o QR Code que aparecera no jogo.
echo Mantenha esta janela aberta durante a partida.
echo.
call npm run controller -- --open
pause
