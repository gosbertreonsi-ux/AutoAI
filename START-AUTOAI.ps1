$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) { throw "Install Node.js 22.13+ first." }
if (!(Test-Path "node_modules/playwright")) {
    npm.cmd install
    if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
}
npm.cmd run setup
if ($LASTEXITCODE -ne 0) { throw "Browser installation failed." }
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw "Tests failed." }
Write-Host "Dashboard: http://127.0.0.1:4780/" -ForegroundColor Green
Write-Host "Ollama must be running for AI tasks." -ForegroundColor Yellow
npm.cmd start
