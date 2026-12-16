# 易理人生・右下角小圖示（Windows）
# 雙擊「啟動易理人生」後，程式縮到右下角（通知區域），不會出現黑色視窗。
#   雙擊圖示：打開易理人生
#   按右鍵：打開易理人生／手機平板連線網址／退出
# 退出時一併關閉背景程式。
param([switch]$Lan)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $here 'runtime.ps1')
$server = Join-Path $here 'server.mjs'
$mode   = if ($Lan) { 'lan' } else { 'pc' }
$state  = Join-Path $env:TEMP ("yili-$mode.json")
$title  = if ($Lan) { '易理人生（手機平板連線）' } else { '易理人生' }

function Open-Url([string]$u) { if ($u) { Start-Process $u } }
function Read-State {
  if (-not (Test-Path $state)) { return $null }
  try { return (Get-Content -Raw -Encoding UTF8 $state | ConvertFrom-Json) } catch { return $null }
}

# 已經開著一份：直接打開網頁，不重複啟動
$created = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\YiliRensheng-$mode", [ref]$created)
if (-not $created) {
  $s = Read-State
  if ($s -and $s.url) { Open-Url $s.url }
  else { [System.Windows.Forms.MessageBox]::Show("$title 已經在右下角執行中。", $title) | Out-Null }
  exit
}

# 右下角圖示：圓底「易」字
function New-YiIcon {
  $bmp = New-Object System.Drawing.Bitmap 32, 32
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(44, 69, 99))), 0, 0, 31, 31)
  $font = New-Object System.Drawing.Font('Microsoft JhengHei', 15, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $fmt = New-Object System.Drawing.StringFormat; $fmt.Alignment = 'Center'; $fmt.LineAlignment = 'Center'
  $g.DrawString('易', $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF(0, 1, 32, 32)), $fmt)
  $g.Dispose()
  return [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
}

$icon = New-Object System.Windows.Forms.NotifyIcon
$icon.Icon = New-YiIcon
$icon.Text = "$title（啟動中…）"
$icon.Visible = $true

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$miOpen = $menu.Items.Add('打開易理人生')
$miOpen.Font = New-Object System.Drawing.Font($miOpen.Font, [System.Drawing.FontStyle]::Bold)
$miLan = $null
if ($Lan) { $miLan = $menu.Items.Add('手機平板連線網址…') }
[void]$menu.Items.Add('-')
$miQuit = $menu.Items.Add('退出')
$icon.ContextMenuStrip = $menu

# 內建的 Node.js（第一次使用時自動解壓，約十幾秒）
$arch = Get-YiliArch
if (-not (Test-Path (Join-Path $YiliRuntime "win-$arch\node.exe")) -and (Test-Path (Join-Path $YiliRuntime "node-win-$arch.zip"))) {
  $icon.ShowBalloonTip(8000, $title, '第一次啟動，正在準備（約十幾秒）……', 'Info')
  [System.Windows.Forms.Application]::DoEvents()
}
$node = $null
try { $node = Get-YiliNode } catch {}
if (-not $node) {
  [System.Windows.Forms.MessageBox]::Show("找不到內建的 Node.js。`n`n請重新下載完整的易理人生（GitHub → Code → Download ZIP），在 ZIP 上按右鍵「全部解壓縮」後再試一次。", $title, 'OK', 'Warning') | Out-Null
  $icon.Visible = $false; $icon.Dispose(); exit
}
Set-YiliPath $node

# 在背景啟動程式（不開視窗）
if (Test-Path $state) { Remove-Item $state -Force }
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $node
$psi.Arguments = '"' + $server + '"' + $(if ($Lan) { ' --lan' } else { '' })
$psi.WorkingDirectory = $here
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
$psi.EnvironmentVariables['YILI_NO_OPEN'] = '1'
$psi.EnvironmentVariables['YILI_STATE_FILE'] = $state
$proc = [System.Diagnostics.Process]::Start($psi)

$script:url = $null
$script:lanUrls = @()
$script:quitting = $false

function Do-Quit {
  if ($script:quitting) { return }
  $script:quitting = $true
  $timer.Stop()
  try { if (-not $proc.HasExited) { $proc.Kill() } } catch {}
  try { Remove-Item $state -Force -ErrorAction SilentlyContinue } catch {}
  $icon.Visible = $false
  $icon.Dispose()
  [System.Windows.Forms.Application]::Exit()
}
function Show-Lan {
  if (-not $script:lanUrls -or $script:lanUrls.Count -eq 0) {
    [System.Windows.Forms.MessageBox]::Show('找不到這台電腦的區域網路位址，請確認已連上 Wi-Fi。', $title) | Out-Null; return
  }
  $list = ($script:lanUrls -join "`n")
  [System.Windows.Forms.Clipboard]::SetText($script:lanUrls[0])
  [System.Windows.Forms.MessageBox]::Show("手機、平板連上和這台電腦相同的 Wi-Fi，在瀏覽器輸入：`n`n$list`n`n（第一個網址已複製。配對碼每次啟動都會換新。若跳出防火牆提示，請選「允許」私人網路。）", $title) | Out-Null
}

$miOpen.add_Click({ Open-Url $script:url })
$icon.add_DoubleClick({ Open-Url $script:url })
if ($miLan) { $miLan.add_Click({ Show-Lan }) }
$miQuit.add_Click({ Do-Quit })

# 等程式就緒、並留意它是否意外結束
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 500
$timer.add_Tick({
  if ($proc.HasExited) {
    $s = Read-State
    $why = if ($s -and $s.error -eq 'EADDRINUSE') { '連線埠被占用，可能已經開著另一份易理人生。' } else { '背景程式意外結束了。' }
    $timer.Stop()
    [System.Windows.Forms.MessageBox]::Show("$title 無法繼續執行：$why`n請再雙擊一次「啟動易理人生」。", $title, 'OK', 'Warning') | Out-Null
    Do-Quit; return
  }
  if (-not $script:url) {
    $s = Read-State
    if ($s -and $s.url) {
      $script:url = $s.url
      if ($s.lan) { $script:lanUrls = @($s.lan) }
      $icon.Text = $title
      $tip = '雙擊圖示打開；不用時按右鍵 →「退出」。'
      if (-not $s.tools -or @($s.tools).Count -eq 0) { $tip = '還沒找到 AI 工具，請先雙擊「安裝AI工具」。' + $tip }
      $icon.ShowBalloonTip(4000, "$title 已在右下角", $tip, 'Info')
      Open-Url $script:url
      if ($Lan) { Show-Lan }
    }
  }
})
$timer.Start()

[System.Windows.Forms.Application]::Run()
$mutex.ReleaseMutex()
