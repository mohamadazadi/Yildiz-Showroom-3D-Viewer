$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$preferred = 17865
$listener = $null
$port = $null

function Get-LanIPv4 {
  try {
    $addrs = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
      Where-Object {
        $_.IPAddress -notlike '127.*' -and
        $_.IPAddress -notlike '169.254.*' -and
        $_.PrefixOrigin -ne 'WellKnown'
      } |
      Sort-Object InterfaceMetric
    if ($addrs) { return $addrs[0].IPAddress }
  } catch {}
  try {
    $entry = [System.Net.Dns]::GetHostEntry([System.Net.Dns]::GetHostName())
    foreach ($a in $entry.AddressList) {
      if ($a.AddressFamily -eq 'InterNetwork') {
        $s = $a.ToString()
        if ($s -notlike '127.*' -and $s -notlike '169.254.*') { return $s }
      }
    }
  } catch {}
  return $null
}

$lanIp = Get-LanIPv4

foreach ($p in $preferred..($preferred + 20)) {
  try {
    $candidate = [System.Net.HttpListener]::new()
    # Local PC
    $candidate.Prefixes.Add("http://127.0.0.1:$p/")
    # Same Wi‑Fi phones / other devices
    if ($lanIp) {
      $candidate.Prefixes.Add("http://${lanIp}:$p/")
    }
    # Catch-all when Windows allows it (may need one-time admin)
    try { $candidate.Prefixes.Add("http://+:$p/") } catch {}
    $candidate.Start()
    $listener = $candidate
    $port = $p
    break
  } catch {
    try { $candidate.Close() } catch {}
    # Retry this port with localhost only (always works without admin)
    try {
      $fallback = [System.Net.HttpListener]::new()
      $fallback.Prefixes.Add("http://127.0.0.1:$p/")
      $fallback.Start()
      $listener = $fallback
      $port = $p
      $lanIp = $null  # LAN bind failed — phone URL unavailable on this run
      break
    } catch {
      try { $fallback.Close() } catch {}
    }
  }
}

if (-not $listener) {
  Write-Host "Could not start local viewer server. Close other apps and try again."
  exit 1
}

$localUrl = "http://127.0.0.1:$port/viewer/Yildiz-Showroom-3D.html"
$phoneUrl = if ($lanIp) { "http://${lanIp}:$port/viewer/Yildiz-Showroom-3D.html" } else { $null }

Write-Host ""
Write-Host " Yildiz Showroom 3D Viewer is running"
Write-Host " ----------------------------------------"
Write-Host " PC browser:"
Write-Host "   $localUrl"
if ($phoneUrl) {
  Write-Host ""
  Write-Host " Phone (same Wi-Fi as this PC):"
  Write-Host "   $phoneUrl"
  Write-Host ""
  Write-Host " On phone: open Safari/Chrome and type that link."
  Write-Host " If it fails, allow Windows Firewall for this port, or"
  Write-Host " run Open-Showroom-3D-Viewer.bat as Administrator once."
} else {
  Write-Host ""
  Write-Host " Phone access: LAN bind failed (Windows blocked it)."
  Write-Host " Fix: right-click Open-Showroom-3D-Viewer.bat -> Run as administrator"
  Write-Host " Then use the Phone link that appears."
}
Write-Host ""
Write-Host " Keep this window open while viewing. Close it to stop."
Write-Host ""

Start-Process $localUrl

$mime = @{
  ".html" = "text/html; charset=utf-8"
  ".htm"  = "text/html; charset=utf-8"
  ".js"   = "text/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".json" = "application/json"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".svg"  = "image/svg+xml"
  ".ico"  = "image/x-icon"
  ".txt"  = "text/plain; charset=utf-8"
  ".md"   = "text/plain; charset=utf-8"
}

$rootFull = [IO.Path]::GetFullPath($root).TrimEnd("\", "/")

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
      $rel = $rel.TrimStart("/")
      if ([string]::IsNullOrWhiteSpace($rel)) {
        $rel = "viewer/Yildiz-Showroom-3D.html"
      }
      $rel = $rel.Replace("/", [IO.Path]::DirectorySeparatorChar.ToString())
      $path = [IO.Path]::GetFullPath([IO.Path]::Combine($rootFull, $rel))
      if (-not $path.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase)) {
        $res.StatusCode = 403
        $res.Close()
        continue
      }
      if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        $res.StatusCode = 404
        $msg = [Text.Encoding]::UTF8.GetBytes("Not found: $rel")
        $res.OutputStream.Write($msg, 0, $msg.Length)
        $res.Close()
        continue
      }
      $ext = [IO.Path]::GetExtension($path).ToLowerInvariant()
      $res.ContentType = $(if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" })
      $bytes = [IO.File]::ReadAllBytes($path)
      $res.ContentLength64 = $bytes.LongLength
      $res.AddHeader("Cache-Control", "no-cache")
      $res.AddHeader("Access-Control-Allow-Origin", "*")
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      $res.Close()
    } catch {
      try { $res.StatusCode = 500; $res.Close() } catch {}
    }
  }
} finally {
  try { $listener.Stop() } catch {}
  try { $listener.Close() } catch {}
}
