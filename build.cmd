@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
where go >nul 2>nul || goto missing
node make.js || goto fail
node core.test.js || goto fail
node strafe.test.js || goto fail
set "CGO_ENABLED=0"
set "GOOS=windows"
set "GOARCH=amd64"
go test studio.go ai.go delivery.go tools_extra.go preferences.go ai_test.go preferences_test.go || goto fail
go build -trimpath -ldflags="-s -w" -o UKS.exe studio.go ai.go delivery.go tools_extra.go preferences.go || goto fail
echo UKS 0.9 build OK
exit /b 0
:missing
echo Node.js and Go are required for building UKS.
:fail
echo Build failed. Check the output above.
pause
exit /b 1
