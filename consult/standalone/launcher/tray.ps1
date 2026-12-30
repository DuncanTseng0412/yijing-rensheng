# 易理人生・右下角小圖示（Windows）
# 雙擊「易理人生.bat」後，程式縮到右下角（通知區域），不會出現黑色視窗。
#   雙擊圖示：打開易理人生
#   按右鍵：打開／個案紀錄資料夾／手機平板連線／安裝或移除 AI 工具／桌面捷徑／開機自動啟動／重新啟動／退出
# 退出時一併關閉背景程式。重新啟動會連這個右下角程式一起換成資料夾裡最新的版本。
# -Quiet：開機自動啟動用，只放圖示、不打開網頁。-Lan：重新啟動時保留手機平板連線。
param([switch]$Quiet, [switch]$Lan)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $here 'runtime.ps1')
$server = Join-Path $here 'server.mjs'
$root   = Split-Path -Parent $here
$state  = Join-Path $env:TEMP 'yili-rensheng.json'
$title  = '易理人生'

function Open-Url([string]$u) { if ($u) { Start-Process $u } }
function Read-State {
  if (-not (Test-Path $state)) { return $null }
  try { return (Get-Content -Raw -Encoding UTF8 $state | ConvertFrom-Json) } catch { return $null }
}

$version = ''
try { $version = (Get-Content -Raw -Encoding UTF8 (Join-Path $root 'version.json') | ConvertFrom-Json).version } catch {}

# 找出其他正在執行的易理人生：右下角程式與它的背景程式。
# 別的工具也可能有 launcher\tray.ps1，所以一定要確認那個資料夾裡有「易理人生」的檔案才算
function Get-OtherYili {
  $all = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='node.exe'")
  $mine = @($all | Where-Object {
    $_.ProcessId -ne $PID -and $_.CommandLine -match '([A-Za-z]:\\[^":]*)\\launcher\\(tray\.ps1|server\.mjs)' -and (Test-Path (Join-Path $Matches[1] '易理人生*'))
  })
  # 先關右下角程式，再關背景程式
  return @($mine | Where-Object { $_.Name -eq 'powershell.exe' }) + @($mine | Where-Object { $_.Name -eq 'node.exe' })
}
function Stop-OtherYili {
  try { foreach ($p in (Get-OtherYili)) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue } } catch {}
}
function Enter-Mutex([int]$ms) {
  try { return $mutex.WaitOne($ms) } catch [System.Threading.AbandonedMutexException] { return $true }
}

# 已經開著同一份：直接打開網頁。開著的是另一份（多半是舊版）：問過後關掉它，換成這一份
$created = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\YiliRensheng", [ref]$created)
if (-not $created) {
  $s = Read-State
  if ($s -and $s.url -and $s.root -eq $root -and $s.version -eq $version) { Open-Url $s.url; exit }
  $old = if ($s -and $s.version) { "（$($s.version)）" } else { '（舊版）' }
  $r = [System.Windows.Forms.MessageBox]::Show("右下角還開著另一份$title$old。`n`n要關掉它，換成這一份（$version）嗎？`n已保存的個案紀錄不受影響；如果正在產生解讀，請先等它寫完。", $title, 'YesNo', 'Question')
  if ($r -ne 'Yes') { if ($s -and $s.url) { Open-Url $s.url }; exit }
  Stop-OtherYili
  if (-not (Enter-Mutex 5000)) {
    [System.Windows.Forms.MessageBox]::Show("沒有成功關掉另一份。`n`n請在右下角的「易」圖示按右鍵 →「退出」，再雙擊一次「易理人生.bat」。", $title, 'OK', 'Warning') | Out-Null
    exit
  }
}

# 上次若是直接關掉視窗，背景程式可能還留著，先清掉
if ($created) { Stop-OtherYili }

# 右下角圖示：圓底「易」字
function New-YiBitmap {
  $bmp = New-Object System.Drawing.Bitmap 32, 32
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(44, 69, 99))), 0, 0, 31, 31)
  $font = New-Object System.Drawing.Font('Microsoft JhengHei', 15, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $fmt = New-Object System.Drawing.StringFormat; $fmt.Alignment = 'Center'; $fmt.LineAlignment = 'Center'
  $g.DrawString('易', $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF(0, 1, 32, 32)), $fmt)
  $g.Dispose()
  return $bmp
}
function New-YiIcon { return [System.Drawing.Icon]::FromHandle((New-YiBitmap).GetHicon()) }
# 桌面捷徑用的圖示檔（ICO 內含一張 32x32 PNG）
function Save-YiIco([string]$file) {
  $ms = New-Object System.IO.MemoryStream
  (New-YiBitmap).Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $png = $ms.ToArray()
  $fs = [System.IO.File]::Create($file)
  $bw = New-Object System.IO.BinaryWriter($fs)
  try {
    $bw.Write([byte[]](0, 0, 1, 0, 1, 0, 32, 32, 0, 0, 1, 0, 32, 0))
    $bw.Write([int]$png.Length); $bw.Write([int]22); $bw.Write($png)
  } finally { $bw.Close() }
}

$icon = New-Object System.Windows.Forms.NotifyIcon
$icon.Icon = New-YiIcon
$icon.Text = "$title（啟動中…）"
$icon.Visible = $true

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$miOpen = $menu.Items.Add('打開易理人生')
$miOpen.Font = New-Object System.Drawing.Font($miOpen.Font, [System.Drawing.FontStyle]::Bold)
$miData = $menu.Items.Add('打開個案紀錄資料夾')
[void]$menu.Items.Add('-')
$miLan = $menu.Items.Add('開啟手機平板連線')
$miLanUrl = $menu.Items.Add('手機平板連線網址…')
$miLanUrl.Visible = $false
[void]$menu.Items.Add('-')
$miInstall = $menu.Items.Add('安裝 AI 工具…')
$miRemove = $menu.Items.Add('移除 AI 工具…')
$miLink = $menu.Items.Add('建立桌面捷徑')
$miAuto = $menu.Items.Add('開機時自動啟動')
[void]$menu.Items.Add('-')
$miRestart = $menu.Items.Add('重新啟動')
$miQuit = $menu.Items.Add('退出')
$miVer = $menu.Items.Add("版本 $version")
$miVer.Enabled = $false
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
$script:proc = $null
$script:lan = $false
$script:url = $null
$script:lanUrls = @()
$script:dataDir = $null
$script:quitting = $false
$script:firstRun = $true

function Start-Yili([bool]$lan) {
  if (Test-Path $state) { Remove-Item $state -Force }
  $script:lan = $lan
  $script:url = $null
  $script:lanUrls = @()
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $node
  $psi.Arguments = '"' + $server + '"' + $(if ($lan) { ' --lan' } else { '' })
  $psi.WorkingDirectory = $here
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.EnvironmentVariables['YILI_NO_OPEN'] = '1'
  $psi.EnvironmentVariables['YILI_STATE_FILE'] = $state
  $script:proc = [System.Diagnostics.Process]::Start($psi)
}
function Stop-Yili {
  try { if ($script:proc -and -not $script:proc.HasExited) { $script:proc.Kill(); [void]$script:proc.WaitForExit(3000) } } catch {}
}
Start-Yili ([bool]$Lan)

# 只問一次：問過就留一個記號檔
function Test-FirstAsk([string]$name) {
  $f = Join-Path $YiliRuntime ("asked-$name.tmp")
  if (Test-Path $f) { return $false }
  try { Set-Content -Path $f -Value '1' -Encoding ASCII } catch {}
  return $true
}
function Open-AiTools([string]$what) {
  $script1 = Join-Path $here 'ai-tools.ps1'
  Start-Process powershell -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + $script1 + '" ' + $what) -WorkingDirectory $root
}
function New-DesktopLink([bool]$quiet) {
  try {
    $ico = Join-Path $YiliRuntime 'yili.ico'
    Save-YiIco $ico
    $file = Join-Path ([Environment]::GetFolderPath('Desktop')) '易理人生.lnk'
    $link = (New-Object -ComObject WScript.Shell).CreateShortcut($file)
    $link.TargetPath = Join-Path $root '易理人生.bat'
    $link.WorkingDirectory = $root
    $link.IconLocation = $ico
    $link.WindowStyle = 7
    $link.Save()
    if (-not $quiet) { [System.Windows.Forms.MessageBox]::Show('已在桌面建立「易理人生」捷徑。', $title) | Out-Null }
  } catch {
    [System.Windows.Forms.MessageBox]::Show("沒有成功建立捷徑。`n`n可以在「易理人生.bat」上按右鍵 →「傳送到」→「桌面（建立捷徑）」。", $title, 'OK', 'Warning') | Out-Null
  }
}

# 開機自動啟動：在「啟動」資料夾放一個捷徑，再按一次就取消
$trayArgs = 'powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $here 'tray.ps1') + '"'
$conhost  = Join-Path $env:SystemRoot 'System32\conhost.exe'
$autoLink = Join-Path ([Environment]::GetFolderPath('Startup')) '易理人生.lnk'
function Switch-AutoStart {
  try {
    if (Test-Path $autoLink) {
      Remove-Item $autoLink -Force
      $msg = '已取消開機自動啟動。'
    } else {
      $link = (New-Object -ComObject WScript.Shell).CreateShortcut($autoLink)
      $link.TargetPath = $conhost
      $link.Arguments = "$trayArgs -Quiet"
      $link.WorkingDirectory = $root
      $link.WindowStyle = 7
      $link.Save()
      $msg = '以後開機後，「易」圖示會自動出現在右下角，不會打開網頁。'
    }
    $miAuto.Checked = (Test-Path $autoLink)
    $icon.ShowBalloonTip(4000, $title, $msg, 'Info')
  } catch {
    [System.Windows.Forms.MessageBox]::Show("沒有成功更改開機自動啟動。`n`n$($_.Exception.Message)", $title, 'OK', 'Warning') | Out-Null
  }
}
$miAuto.Checked = (Test-Path $autoLink)
$script:restart = $false

function Do-Quit {
  if ($script:quitting) { return }
  $script:quitting = $true
  $timer.Stop()
  Stop-Yili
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
$miData.add_Click({
  if (-not $script:dataDir) { return }
  if (-not (Test-Path $script:dataDir)) { New-Item -ItemType Directory -Path $script:dataDir -Force | Out-Null }
  Start-Process explorer.exe ('"' + $script:dataDir + '"')
})
$miLan.add_Click({
  $ask = if ($script:lan) { '關閉手機平板連線？' } else { '開啟手機平板連線？' }
  $r = [System.Windows.Forms.MessageBox]::Show("$ask`n`n易理人生會重新啟動並打開新分頁，請先等目前的解讀寫完，再關閉舊分頁。已保存的個案紀錄不受影響。", $title, 'YesNo', 'Question')
  if ($r -ne 'Yes') { return }
  $timer.Stop()
  Stop-Yili
  Start-Yili (-not $script:lan)
  $timer.Start()
})
$miLanUrl.add_Click({ Show-Lan })
$miInstall.add_Click({ Open-AiTools 'install' })
$miRemove.add_Click({ Open-AiTools 'remove' })
$miLink.add_Click({ New-DesktopLink $false })
$miAuto.add_Click({ Switch-AutoStart })
$miRestart.add_Click({
  $r = [System.Windows.Forms.MessageBox]::Show("要重新啟動，換成最新的程式嗎？`n`n會打開新分頁，舊分頁請關掉。如果正在產生解讀，請先等它寫完。已保存的個案紀錄不受影響。", $title, 'YesNo', 'Question')
  if ($r -ne 'Yes') { return }
  $script:restart = $true
  Do-Quit
})
$miQuit.add_Click({ Do-Quit })

# 等程式就緒、並留意它是否意外結束
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 500
$timer.add_Tick({
  if ($script:proc.HasExited) {
    $s = Read-State
    $why = if ($s -and $s.error -eq 'EADDRINUSE') { '連線埠被占用，可能已經開著另一份易理人生。' } else { '背景程式意外結束了。' }
    $timer.Stop()
    [System.Windows.Forms.MessageBox]::Show("$title 無法繼續執行：$why`n請再雙擊一次「易理人生.bat」。", $title, 'OK', 'Warning') | Out-Null
    Do-Quit; return
  }
  if (-not $script:url) {
    $s = Read-State
    if ($s -and $s.url) {
      $script:url = $s.url
      $script:dataDir = $s.dataDir
      if ($s.lan) { $script:lanUrls = @($s.lan) }
      $icon.Text = if ($script:lan) { "$title（手機平板連線中）" } else { $title }
      $miLan.Text = if ($script:lan) { '關閉手機平板連線' } else { '開啟手機平板連線' }
      $miLanUrl.Visible = $script:lan
      if (-not ($Quiet -and $script:firstRun)) { Open-Url $script:url }
      if ($Quiet) { $script:firstRun = $false }
      if ($script:firstRun) {
        $script:firstRun = $false
        $icon.ShowBalloonTip(4000, "$title 已在右下角", '雙擊圖示打開；其他功能與退出請按右鍵。', 'Info')
        $noAi = (-not $s.tools -or @($s.tools).Count -eq 0)
        if (Test-FirstAsk 'link') {
          if ([System.Windows.Forms.MessageBox]::Show('要在桌面建立「易理人生」捷徑嗎？', $title, 'YesNo', 'Question') -eq 'Yes') { New-DesktopLink $true }
        }
        if ($noAi -and (Test-FirstAsk 'ai')) {
          if ([System.Windows.Forms.MessageBox]::Show("還沒找到 AI 工具，要現在安裝嗎？`n`n之後也可以在右下角圖示按右鍵 →「安裝 AI 工具」。", $title, 'YesNo', 'Question') -eq 'Yes') { Open-AiTools 'install' }
        }
      }
      if ($script:lan) { Show-Lan }
    }
  }
})
$timer.Start()

# 桌面捷徑還指著別的資料夾（多半是舊版）時，直接改成這一份並告知；不然下次從捷徑又會打開舊版
try {
  $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) '易理人生.lnk'
  if (Test-Path $lnk) {
    $to = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk).TargetPath
    if ($to -ne (Join-Path $root '易理人生.bat')) {
      [void](Test-FirstAsk 'link')
      New-DesktopLink $true
      [System.Windows.Forms.MessageBox]::Show("桌面的「易理人生」捷徑原本指向另一個資料夾，已改成打開這一份（$version）。", $title) | Out-Null
    }
  }
} catch {}

[System.Windows.Forms.Application]::Run()
$mutex.ReleaseMutex()
$mutex.Dispose()
# 重新啟動：先放掉上面的鎖，再開一個全新的右下角程式
if ($script:restart) {
  $more = if ($script:lan) { ' -Lan' } else { '' }
  if (Test-Path $conhost) { Start-Process $conhost -ArgumentList "$trayArgs$more" -WorkingDirectory $root }
  else { Start-Process powershell -ArgumentList ($trayArgs.Substring(11) + $more) -WindowStyle Hidden -WorkingDirectory $root }
}
