param(
  [int]$Port = 8080
)

$Root = (Resolve-Path $PSScriptRoot).Path
$Listener = New-Object System.Net.HttpListener
$Prefix = "http://localhost:$Port/"
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".webp" = "image/webp"
  ".md"   = "text/markdown; charset=utf-8"
}

Write-Host "FigFinder local server running at $Prefix"
Write-Host "  App:            ${Prefix}app/"
Write-Host "  Curation tool:  ${Prefix}curation/curate.html"
Write-Host "Press Ctrl+C to stop."

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $ReqPath = $Context.Request.Url.AbsolutePath.TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = "app/index.html" }
    elseif ($ReqPath.EndsWith('/')) { $ReqPath += "index.html" }

    $RelPath = $ReqPath -replace '/', [IO.Path]::DirectorySeparatorChar
    $Candidate = [IO.Path]::GetFullPath((Join-Path $Root $RelPath))

    if (-not $Candidate.StartsWith($Root, [StringComparison]::OrdinalIgnoreCase)) {
      $Context.Response.StatusCode = 403
      $Context.Response.Close()
      continue
    }

    if ((Test-Path $Candidate -PathType Container)) {
      $Candidate = Join-Path $Candidate "index.html"
    }

    if (Test-Path $Candidate -PathType Leaf) {
      $Ext = [IO.Path]::GetExtension($Candidate).ToLowerInvariant()
      $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Bytes = [IO.File]::ReadAllBytes($Candidate)
      $Context.Response.ContentType = $ContentType
      $Context.Response.ContentLength64 = $Bytes.Length
      $Context.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    } else {
      $Context.Response.StatusCode = 404
      $Msg = [Text.Encoding]::UTF8.GetBytes("404 Not Found")
      $Context.Response.OutputStream.Write($Msg, 0, $Msg.Length)
    }
    $Context.Response.Close()
  }
} finally {
  $Listener.Stop()
}
