param([string]$JavaHome = '', [string]$AndroidSdk = '', [switch]$SkipPrepare, [string]$OutputApk = 'deliverables/RoadSaathi-debug.apk')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (!$JavaHome) {
  $JavaHome = @('C:\Program Files\Android\Android Studio1\jbr','C:\Program Files\Android\Android Studio\jbr',$env:JAVA_HOME) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'bin/java.exe')) } | Select-Object -First 1
}
if (!$JavaHome) { throw 'JDK 21 required. Pass -JavaHome with its installed directory.' }
if (!$AndroidSdk) { $AndroidSdk = Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
if (!(Test-Path $AndroidSdk)) { throw 'Android SDK required. Pass -AndroidSdk with its directory.' }
$env:JAVA_HOME = $JavaHome
$env:GRADLE_USER_HOME = Join-Path $env:TEMP 'rs-gradle-bin'
New-Item -ItemType Directory -Force -Path 'tmp/sockets' | Out-Null
$socketPath = Join-Path $PWD 'tmp/sockets'
$env:JAVA_TOOL_OPTIONS = '-Djava.net.preferIPv4Stack=true -Djava.nio.channels.spi.SelectorProvider=sun.nio.ch.WindowsSelectorProvider -Djdk.net.unixdomain.tmpdir="' + $socketPath + '"'
[System.IO.File]::WriteAllText((Join-Path $PWD 'android/local.properties'), 'sdk.dir=' + $AndroidSdk.Replace('\','/'))
if (!$SkipPrepare) {
  node scripts/android-prepare.mjs
  if ($LASTEXITCODE) { throw 'Bundling failed.' }
  npx.cmd cap sync android
  if ($LASTEXITCODE) { throw 'Capacitor sync failed.' }
}
& .\android\gradlew.bat -p android assembleDebug --no-daemon --no-watch-fs --max-workers=2 --console=plain
if ($LASTEXITCODE) { throw 'Android build failed.' }
Copy-Item -LiteralPath 'android/app/build/outputs/apk/debug/app-debug.apk' -Destination $OutputApk -Force
Get-FileHash $OutputApk -Algorithm SHA256
