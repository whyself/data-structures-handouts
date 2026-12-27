# 一键启动数据结构可视化复习站本地预览
$root = $PSScriptRoot
Write-Host "启动本地服务根目录: $root" -ForegroundColor Cyan
Write-Host "浏览器打开: http://127.0.0.1:8765/index.html" -ForegroundColor Green
Start-Process "http://127.0.0.1:8765/index.html"
Push-Location $root
python -m http.server 8765 --bind 127.0.0.1
Pop-Location
