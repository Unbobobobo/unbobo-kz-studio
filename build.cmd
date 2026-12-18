@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
where go >nul 2>nul || goto missing
node build-webview.cjs || goto fail
echo UKS Desktop build OK
exit /b 0
:missing
echo Node.js and Go are required for building UKS.
:fail
echo Build failed. Check the output above.
pause
exit /b 1
