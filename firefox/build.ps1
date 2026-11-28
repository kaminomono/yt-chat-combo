# 產生 Firefox 版：把共用程式碼複製到 dist/firefox，並換上 firefox/manifest.json
# 用法（在專案根目錄）：powershell -ExecutionPolicy Bypass -File firefox/build.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out  = Join-Path $root 'dist/firefox'

if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Force $out | Out-Null

$files = 'background.js','common.js','content-chat.js','harvest-main.js','i18n.js','options.html','options.js','selectors.js'
foreach ($f in $files) { Copy-Item (Join-Path $root $f) $out }
Copy-Item -Recurse (Join-Path $root '_locales') $out
Copy-Item (Join-Path $PSScriptRoot 'manifest.json') $out

Write-Host "Firefox 版已輸出到 $out"
Write-Host "測試：about:debugging → 此 Firefox → 載入暫用附加元件 → 選 dist/firefox/manifest.json"
Write-Host "打包：cd dist/firefox; web-ext build"
