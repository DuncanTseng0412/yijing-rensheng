# 易理人生・內建 Node.js（Windows）
# 下載包裡附了 Node.js（一般電腦 x64 與 ARM 筆電兩種）與 npm，第一次使用時自動解壓到 runtime 資料夾，
# 不安裝到系統、不改系統設定；刪掉易理人生資料夾就全部移除。
# AI 工具（Gemini CLI、Codex、Claude Code）也裝在 runtime\ai 裡。

$YiliRoot    = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$YiliRuntime = Join-Path $YiliRoot 'runtime'
$YiliAi      = Join-Path $YiliRuntime 'ai'

function Get-YiliArch {
  try {
    $a = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()
    if ($a -match 'Arm64') { return 'arm64' }
  } catch {}
  if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { return 'arm64' }
  return 'x64'
}

function Expand-YiliZip([string]$zip, [string]$dest) {
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $tmp = "$dest.tmp"
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $tmp)
  if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
  Move-Item $tmp $dest
}

# 回傳 node.exe 的完整路徑；內建的優先，沒有內建檔時改用電腦上已安裝的 Node.js；都沒有就回傳 $null
function Get-YiliNode {
  $arch = Get-YiliArch
  $dir  = Join-Path $YiliRuntime "win-$arch"
  $exe  = Join-Path $dir 'node.exe'
  $zip  = Join-Path $YiliRuntime "node-win-$arch.zip"
  if (-not (Test-Path $exe) -and (Test-Path $zip)) { Expand-YiliZip $zip $dir }
  if (Test-Path $exe) { return $exe }
  $sys = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($sys) { return $sys.Source }
  return $null
}

# 內建的 npm（安裝 AI 工具用）；沒有就回傳 $null，改用電腦上的 npm
function Get-YiliNpm {
  $cli = Join-Path $YiliRuntime 'npm\bin\npm-cli.js'
  $zip = Join-Path $YiliRuntime 'npm.zip'
  if (-not (Test-Path $cli) -and (Test-Path $zip)) { Expand-YiliZip $zip (Join-Path $YiliRuntime 'npm-x'); Move-Item (Join-Path $YiliRuntime 'npm-x\npm') (Join-Path $YiliRuntime 'npm'); Remove-Item (Join-Path $YiliRuntime 'npm-x') -Recurse -Force }
  if (Test-Path $cli) { return $cli }
  return $null
}

# 讓 node、npm 與裝在 runtime\ai 的 AI 工具都找得到
function Set-YiliPath([string]$node) {
  if (-not (Test-Path $YiliAi)) { New-Item -ItemType Directory -Path $YiliAi -Force | Out-Null }
  $nodeDir = Split-Path -Parent $node
  $env:PATH = "$YiliAi;$nodeDir;" + $env:PATH
  $env:YILI_AI_PREFIX = $YiliAi
}
