# Makes the Microsoft Store package dist\Peeky-<version>-x64.msix. It is not signed: the Store signs it.
#
# The program is built here once more, without the folder names of this computer: Rust writes the paths of the
# libraries it was built from into the program, and they contain the name of the person who built it.
#
# identity.json holds the four values Partner Center shows under "Product identity" once the name is reserved.
# They have to match to the letter. -Layout stops before packing: the folder dist\store can then be tried out with
#   Add-AppxPackage -Register dist\store\AppxManifest.xml     (needs Developer Mode)
param([switch]$Layout)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$bin = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin" -Directory | Where-Object { Test-Path "$($_.FullName)\x64\makeappx.exe" } | Sort-Object { [version]$_.Name } | Select-Object -Last 1
if (-not $bin) { throw 'The Windows SDK is not installed.' }
$sdk = "$($bin.FullName)\x64"
function Invoke-Tool([string]$name, [string[]]$with) {
    $out = & "$sdk\$name" @with
    if ($LASTEXITCODE -ne 0) { $out | Select-Object -Last 25 | Write-Host; throw "$name failed" }
}

$version = (Select-String -Path "$root\src-tauri\Cargo.toml" -Pattern '^version = "(.+)"').Matches[0].Groups[1].Value
$id = Get-Content "$PSScriptRoot\identity.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$paths = @("$env:USERPROFILE=~", "$env:USERPROFILE\.cargo=cargo", "$env:USERPROFILE\.rustup=rustup", "$root=peeky")   # the last one that fits counts
$env:CARGO_ENCODED_RUSTFLAGS = ($paths | ForEach-Object { "--remap-path-prefix=$_" }) -join [char]0x1f
Push-Location "$root\src-tauri"
cmd /c "cargo build --release --locked --target-dir target\store 2>&1"
Pop-Location
if ($LASTEXITCODE -ne 0) { throw 'The build failed.' }
$exe = "$root\src-tauri\target\store\release\peeky.exe"
$text = [Text.Encoding]::GetEncoding(28591).GetString([IO.File]::ReadAllBytes($exe))
if ($text.IndexOf($env:USERPROFILE, [StringComparison]::OrdinalIgnoreCase) -ge 0) { throw 'The program still names this computer''s user folder.' }
if ((Get-Item $exe).VersionInfo.ProductVersion -notlike "$version*") { throw "The release build is not version $version. Build it first." }

$dir = "$root\dist\store"
if (Test-Path $dir) { Remove-Item $dir -Recurse -Force }
New-Item -ItemType Directory "$dir\Assets" | Out-Null
Copy-Item $exe "$dir\Peeky.exe"
Copy-Item "$PSScriptRoot\Assets\*.png" "$dir\Assets"
$xml = Get-Content "$PSScriptRoot\AppxManifest.xml" -Raw -Encoding UTF8
$fill = @{ NAME = $id.name; PUBLISHER = $id.publisher; PUBLISHERNAME = $id.publisherName; DISPLAY = $id.displayName; VERSION = $version }
foreach ($k in $fill.Keys) { $xml = $xml.Replace("{{$k}}", [Security.SecurityElement]::Escape($fill[$k])) }
[IO.File]::WriteAllText("$dir\AppxManifest.xml", $xml, (New-Object Text.UTF8Encoding $false))

# the index of the pictures in all their sizes, in one file
$conf = "$root\dist\priconfig.xml"
Invoke-Tool makepri.exe @('createconfig', '/cf', $conf, '/dq', 'en-US', '/pv', '10.0.0', '/o')
$c = [xml](Get-Content $conf -Raw)
$c.resources.RemoveChild($c.resources.packaging) | Out-Null
$c.Save($conf)
Invoke-Tool makepri.exe @('new', '/pr', $dir, '/cf', $conf, '/mn', "$dir\AppxManifest.xml", '/of', "$dir\resources.pri", '/o')
Remove-Item $conf
if ($Layout) { Write-Host "laid out in $dir"; return }

$msix = "$root\dist\Peeky-$version-x64.msix"
Invoke-Tool makeappx.exe @('pack', '/d', $dir, '/p', $msix, '/o')
Get-Item $msix | Select-Object Name, Length
if ($id.publisher -match '0{8}-0{4}') { Write-Warning 'identity.json still holds placeholder values: Partner Center will not take this package.' }
