param(
  [ValidateSet("ui", "run")]
  [string]$Mode = "ui",
  [string]$Prompt = 'Open the app "أكاديمية عاكفين" and verify the Arabic RTL login screen renders cleanly with the logo, email field, password field, and login button.',
  [ValidateSet("flash", "pro")]
  [string]$Profile = "flash"
)

$ErrorActionPreference = "Stop"
$ArtemisDir = "F:\Digitell\Quran-Academy-Hub\artemis"
$AdbBin = "C:\Users\Omar\AppData\Local\Android\Sdk\platform-tools\adb.exe"

if (-not (Test-Path $ArtemisDir)) {
  Write-Error "Google ARTEMIS directory not found at $ArtemisDir"
  exit 1
}

if (Test-Path $AdbBin) {
  Write-Host "Checking connected Android devices..." -ForegroundColor Cyan
  $devices = & $AdbBin devices
  Write-Host ($devices -join "`n")

  if (($devices -join "`n") -match "\tdevice") {
    Write-Host "Setting up adb reverse tcp:5000 tcp:5000 and tcp:5173 tcp:5173..." -ForegroundColor Green
    & $AdbBin reverse tcp:5000 tcp:5000 | Out-Null
    & $AdbBin reverse tcp:5173 tcp:5173 | Out-Null
  } else {
    Write-Warning "No Android device/emulator connected yet. Connect a phone with USB Debugging or start an Android Emulator before running device tests."
  }
} else {
  Write-Warning "ADB not found at $AdbBin. Update `$AdbBin if installed elsewhere."
}

$envFile = Join-Path $ArtemisDir ".env"
if (Test-Path $envFile) {
  $envContent = Get-Content $envFile -Raw
  if ($envContent -notmatch "(?m)^(GEMINI_API_KEY|GOOGLE_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|OPEN_ROUTER_API_KEY|XAI_API_KEY)=\S+") {
    Write-Warning "No LLM API key detected in $envFile. Add GEMINI_API_KEY (or another provider key) before running autonomous tasks."
  }
}

Set-Location $ArtemisDir
if ($Mode -eq "ui") {
  Write-Host "Launching Google ARTEMIS Web UI (http://localhost:8000)..." -ForegroundColor Green
  & ".\start.bat"
} else {
  Write-Host "Running ARTEMIS CLI test ($Profile): $Prompt" -ForegroundColor Green
  uv run artemis run "$Prompt" --profile $Profile
}
