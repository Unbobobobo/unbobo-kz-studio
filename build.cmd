@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
where go >nul 2>nul || goto missing
where npm.cmd >nul 2>nul || goto missing
call npm.cmd ci --include=dev --prefer-offline || goto fail
node build-webview.cjs || goto fail
echo UKS Desktop build OK
exit /b 0
:missing
echo Node.js with npm and Go are required for building UKS.
:fail
echo Build failed. Check the output above.
pause
exit /b 1
