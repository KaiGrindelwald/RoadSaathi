param([string]$Apk='deliverables/RoadSaathi-debug.apk')
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[System.IO.Compression.ZipFile]::OpenRead((Join-Path $PWD $Apk))
$secrets=@()
if(Test-Path '.env'){
  foreach($line in [System.IO.File]::ReadAllLines((Join-Path $PWD '.env'))){
    if($line -match '^\s*([A-Z_]*(?:KEY|TOKEN|SECRET|PASSWORD|ACCESS_CODE)[A-Z_]*)\s*=\s*(.+?)\s*$'){
      $value=$Matches[2].Trim('"',"'")
      if($value.Length -ge 12){$secrets+=$value}
    }
  }
}
$count=0
try{
  foreach($entry in $archive.Entries){
    if($entry.FullName -match '(?:^|/)(?:\.env|providers\.local\.json|.*\.jks|.*\.keystore)$'){throw 'Private configuration or signing material found in APK.'}
    if($entry.FullName -notmatch '^assets/') {continue}
    $reader=[System.IO.StreamReader]::new($entry.Open());try{$content=$reader.ReadToEnd()}finally{$reader.Dispose()}
    foreach($secret in $secrets){if($content.Contains($secret)){throw 'A private server credential value was found in a client asset.'}}
    $count++
  }
  $configEntry=$archive.GetEntry('assets/capacitor.config.json')
  $reader=[System.IO.StreamReader]::new($configEntry.Open());try{$config=$reader.ReadToEnd() | ConvertFrom-Json}finally{$reader.Dispose()}
  if($config.server.url){throw 'APK unexpectedly loads a remote development website.'}
  foreach($name in @('index.html','app.js','native-entry.js','api-config.js','recorder.js','viewfinder.js','ask.js','interpreter.js')){
    if(!$archive.GetEntry('assets/public/'+$name)){throw "Missing bundled interface asset: $name"}
  }
  Write-Output "Verified $count packaged assets: required interface present, no remote server.url, no matching .env credential values or private configuration files."
}finally{$archive.Dispose()}
Get-FileHash $Apk -Algorithm SHA256
