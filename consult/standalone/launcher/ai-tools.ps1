# 易理人生・安裝／移除 AI 工具（Windows，由右下角圖示的右鍵選單開啟）
# 用內建的 Node.js 與 npm，AI 工具裝在易理人生資料夾的 runtime\ai 裡。
param([string]$Mode = 'install')
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $here 'runtime.ps1')
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Host ''
Write-Host '  正在準備（第一次需要十幾秒）……'
$node = Get-YiliNode
if (-not $node) {
  Write-Host ''
  Write-Host '  找不到內建的 Node.js。請重新下載完整的易理人生（GitHub → Code → Download ZIP），解壓縮後再試一次。'
  Read-Host '  按 Enter 關閉' | Out-Null
  exit 1
}
Set-YiliPath $node
$npm = Get-YiliNpm
if ($npm) { $env:YILI_NPM = $npm }
& $node (Join-Path $here 'ai-tools.mjs') $Mode
Write-Host ''
Read-Host '  按 Enter 關閉這個視窗' | Out-Null
