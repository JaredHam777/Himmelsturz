[CmdletBinding()]
param(
  [ValidateSet('Play','Editor','Review','SurfaceReview','StairReview','HangarWalk','HangarReview','Build','Reimport','Export','Package','Candidate')]
  [string]$Mode = 'Play',
  [string]$EngineRoot = $env:UE_5_9_ROOT,
  [string]$Blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
)
$ErrorActionPreference='Stop'
$project=Join-Path $PSScriptRoot 'Himmel.uproject'
if (!$EngineRoot) {
  $registered=Get-ItemPropertyValue -Path 'HKLM:/SOFTWARE/EpicGames/Unreal Engine/5.9' -Name InstalledDirectory -ErrorAction SilentlyContinue
  $engines=@('C:\Dev\UE_5.9','C:\UE_5.9','C:\Program Files\Epic Games\UE_5.9','C:\Epic Games\UE_5.9',$registered)
  $data="$env:ProgramData/Epic/UnrealEngineLauncher/LauncherInstalled.dat"
  if (Test-Path $data) {
    $engines+=@((Get-Content $data -Raw | ConvertFrom-Json).InstallationList | Where-Object AppName -eq 'UE_5.9' | ForEach-Object InstallLocation)
  }
  $engines+='D:\UE_5.9'
  $EngineRoot=$engines | Where-Object {$_ -and (Test-Path "$_/Engine/Binaries/Win64/UnrealEditor.exe")} | Select-Object -First 1
}
if (!$EngineRoot) {throw 'Set UE_5_9_ROOT to the folder containing Engine, or pass -EngineRoot.'}
$engine=Join-Path $EngineRoot 'Engine'
$editor=Join-Path $engine 'Binaries\Win64\UnrealEditor.exe'
$commandlet=Join-Path $engine 'Binaries\Win64\UnrealEditor-Cmd.exe'
function Assert-HimmelExit {
  if ($LASTEXITCODE -ne 0) {throw "Himmelsturz command failed with code $LASTEXITCODE"}
}
if ($Mode -eq 'Export') {
  Push-Location (Split-Path $PSScriptRoot)
  try {
    & node unreal/Tools/export_rooms.mjs
    Assert-HimmelExit
    foreach($stage in 'export_rooms','export_decks','alps') {
      & $Blender --background --factory-startup --python-exit-code 1 --python "unreal/Tools/$stage.py"
      Assert-HimmelExit
    }
    & python unreal/Tools/audio.py
    Assert-HimmelExit
  } finally { Pop-Location }
  return
}
if ($Mode -in 'Build','Package','Candidate' -or !(Test-Path "$PSScriptRoot/Binaries/Win64/UnrealEditor-Himmel.dll")) {
  $localSdk=Join-Path $env:LOCALAPPDATA "Himmel/AutoSDK"
  if (!$env:UE_SDKS_ROOT -and (Test-Path $localSdk)) { $env:UE_SDKS_ROOT=$localSdk }
  & "$engine/Build/BatchFiles/Build.bat" HimmelEditor Win64 Development "-Project=$project" -WaitMutex -NoHotReloadFromIDE -MaxParallelActions=3
  Assert-HimmelExit
  if ($Mode -eq 'Build') {return}
}
switch ($Mode) {
  {$_ -in 'Package','Candidate'} {
    $archive=Join-Path (Split-Path $PSScriptRoot) 'release/HimmelUE'
    if ($Mode -eq 'Candidate') { $archive=Join-Path (Split-Path $PSScriptRoot) 'release/HangarUE' }
    & $commandlet $project -run=DataValidation -unattended -nullrhi -nop4 -nosound -stdout
    Assert-HimmelExit
    & "$engine/Build/BatchFiles/RunUAT.bat" BuildCookRun "-project=$project" -noP4 -platform=Win64 -clientconfig=Shipping -build -cook -stage -pak -archive "-archivedirectory=$archive" -map=/Game/Airship -unattended -noeditorbuild -utf8output -UbtArgs="-MaxParallelActions=3"
    Assert-HimmelExit
  }
  'Editor' {Start-Process $editor -ArgumentList "`"$project`" -ModelContextProtocolStartServer -ModelContextProtocolPort=8001"}
  'Play' {Start-Process $editor -ArgumentList "`"$project`" -game -windowed -ResX=1440 -ResY=810 -NoSplash"}
  'SurfaceReview' {
    & $Blender --background --factory-startup --python-exit-code 1 --python "$PSScriptRoot/Tools/room_faces.py"
    Assert-HimmelExit
    $flags=@('-game','-windowed','-ResX=1280','-ResY=720','-NoSplash','-unattended','-RenderOffscreen','-NoSound','-UseFixedTimeStep','-FPS=30','-stdout')
    $log=Join-Path $PSScriptRoot 'Intermediate/CombatReview.log'
    & $commandlet $project @flags -ShipReview -CombatReview | Tee-Object -FilePath $log
    Assert-HimmelExit
    foreach ($check in 'COMBAT AIM 1.00 FOV 62.0','COMBAT CONTACT 64 aim 0.00.* 0 PTS','COMBAT CONTACT 138 .* 100 PTS','COMBAT FIRE 1 ','COMBAT REVIEW COMPLETE') {
      if (!(Select-String -Path $log -Pattern $check)) { throw "Missing combat result $check" }
    }
    & $commandlet $project @flags -HangarReview -SurfaceReview
    Assert-HimmelExit
    & python "$PSScriptRoot/Tools/surface_audit.py"
    Assert-HimmelExit
    & python "$PSScriptRoot/Tools/frame_check.py"
    Assert-HimmelExit
  }
  'StairReview' {
    foreach ($scene in '-HangarReview','-Onboard') {
      & $commandlet $project -game -NoSplash -unattended -nullrhi -NoSound $scene -StairReview -UseFixedTimeStep -FPS=30 -stdout
      Assert-HimmelExit
    }
  }
  'HangarWalk' {
    & $commandlet $project -game -NoSplash -unattended -nullrhi -NoSound -HangarReview -HangarWalk -UseFixedTimeStep -FPS=30 -stdout
    Assert-HimmelExit
  }
  'HangarReview' {
    & $commandlet $project -game -windowed -ResX=1280 -ResY=720 -NoSplash -unattended -RenderOffscreen -NoSound -HangarReview -UseFixedTimeStep -FPS=30 -stdout
    Assert-HimmelExit
  }
  'Review' {
    & $commandlet $project -game -windowed -ResX=1280 -ResY=720 -NoSplash -unattended -RenderOffscreen -NoSound -ShipReview -UseFixedTimeStep -FPS=30 -stdout
    Assert-HimmelExit
  }
  'Reimport' {
    $flag="$PSScriptRoot/Intermediate/Rooms/reimport"
    New-Item -ItemType File -Path $flag -Force | Out-Null
    try {
      foreach($stage in 'import_ship','author_depth','map') {
        & $commandlet $project -run=pythonscript "-script=$PSScriptRoot/Tools/$stage.py" -unattended -AllowCommandletRendering -RenderOffscreen -nosound -nop4 -stdout -NoSplash -NoLiveCoding
        Assert-HimmelExit
      }
    } finally {Remove-Item -LiteralPath $flag}
  }
}
