# Install only Microsoft's .NET Framework 4.6.2 headers and Win64 libraries
# in UE's supported per-process AutoSDK layout. No system registry changes.
$ErrorActionPreference='Stop'
$catalog=Get-ChildItem "$env:ProgramData/Microsoft/VisualStudio/Packages/_Instances/*/catalog.json" |
    Where-Object {Select-String -LiteralPath $_.FullName -SimpleMatch 'Microsoft.Net.4.6.2.SDK' -Quiet} |
    Select-Object -First 1
if (!$catalog) {throw 'Install Visual Studio Build Tools with C++ and the .NET Framework SDK.'}
$packages=(Get-Content $catalog.FullName -Raw | ConvertFrom-Json -AsHashtable -Depth 100).packages
$payload=($packages | Where-Object id -eq 'Microsoft.Net.4.6.2.SDK').payloads | Where-Object fileName -Like '*.cab' | Select-Object -First 1
if (!$payload -or ([uri]$payload.url).Scheme -ne 'https') {throw 'SDK payload missing from the local Microsoft installer catalog.'}
$temp=Join-Path $env:TEMP ("Himmel-"+[guid]::NewGuid())
New-Item -ItemType Directory $temp | Out-Null
Invoke-WebRequest $payload.url -OutFile "$temp/net.cab"
if ((Get-FileHash "$temp/net.cab").Hash -ne $payload.sha256) {throw 'SDK checksum mismatch'}
expand.exe "$temp/net.cab" -F:SDK_netfx_* $temp | Out-Null
if ($LASTEXITCODE -ne 0) {throw 'Cannot extract SDK'}
$sdk="$env:LOCALAPPDATA/Himmel/AutoSDK/HostWin64/Win64/Windows Kits/NETFXSDK/4.6.2"
New-Item -ItemType Directory -Force "$sdk/Include/um","$sdk/Lib/um/x64" | Out-Null
Get-ChildItem $temp -File | ForEach-Object {
    if ($_.Name -match '^SDK_netfx_headers_(.+)_F$') {Copy-Item -LiteralPath $_.FullName -Destination "$sdk/Include/um/$($Matches[1])"}
    if ($_.Name -match '^SDK_netfx_libs_amd64_(.+)_F$') {Copy-Item -LiteralPath $_.FullName -Destination "$sdk/Lib/um/x64/$($Matches[1])"}
}
if (!(Test-Path "$sdk/Include/um/mscoree.h") -or !(Test-Path "$sdk/Lib/um/x64/mscoree.lib")) {throw 'SDK is incomplete'}
Write-Output $sdk
