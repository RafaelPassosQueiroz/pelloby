@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 22.18 ou posterior para iniciar o jogo.
  pause
  exit /b 1
)
if not exist "node_modules\vite" (
  echo Instalando as dependencias...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
if not exist "dist\index.html" (
  echo Gerando a versao compilada...
  call npm run build
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo.
echo CLASSICO / FIVE - VERSAO COMPILADA
echo Arquivos prontos para jogar, sem o servidor de desenvolvimento.
echo Mantenha esta janela aberta durante a partida.
echo Endereco: http://127.0.0.1:4173/
echo.
call npm run preview -- --open --port 4173 --strictPort
pause
