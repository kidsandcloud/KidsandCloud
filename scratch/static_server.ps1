param([int]$Port = 8085)

$docRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\frontend")).Path
$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "Petals static server listening on $prefix"
} catch {
    Write-Host "Failed to bind $prefix : $_"
    exit 1
}

function Get-Sha256Hex([string]$text) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    $hash = $sha.ComputeHash($bytes)
    return ([System.BitConverter]::ToString($hash)).Replace("-", "").ToLower()
}

$allowedUserHashes = @(
    "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918",
    "a3886109eb58792a9ecbccbf6200e685a1021c05fbca4e923057e106ce313f0e",
    "955e85d6e279610a860f1bbd81e80d82f81c7226e1c21a48428d5072a9615bad",
    "de6c340fef7e5abe82073155c8ab82720981c892f80ba405a47514f341a604a2",
    "92e69e01f432980c71b229f77f58771f6c56608ef61d00d9586428a75ab8a471",
    "1fae9d81840b7da6d88c02e82527a520bf24ce8ca77abb67439018852e422798"
)
$allowedPassHashes = @(
    "b6eee89209b4e5574a35b23aeb0506199b2462fbd488c091e1a252b0880e6b06",
    "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9",
    "e86f78a8a3caf0b60d8e74e5942aa6d86dc150cd3c03338aef25b7d2d7e3acc7"
)
$localUsers = @("admin", "petals", "ilampirai", "jalakandeshwaran", "lavanya")
$localPasses = @("admin123", "Admin@123", "admin", "petals123", "ilampirai123", "123456")

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm"  = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".webp" = "image/webp"
    ".ico"  = "image/x-icon"
    ".woff" = "font/woff"
    ".woff2"= "font/woff2"
    ".ttf"  = "font/ttf"
}

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        # CORS preflight
        if ($request.HttpMethod -eq "OPTIONS") {
            $response.StatusCode = 200
            $response.AddHeader("Access-Control-Allow-Origin", "*")
            $response.AddHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            $response.AddHeader("Access-Control-Allow-Headers", "*")
            $response.Close()
            continue
        }

        $urlPath = $request.Url.AbsolutePath
        if ($urlPath -eq "/" -or [string]::IsNullOrEmpty($urlPath)) {
            $urlPath = "/index.html"
        }

        # Handle /api/auth/admin/login locally with real AuthController hashes
        if ($urlPath -eq "/api/auth/admin/login" -and $request.HttpMethod -eq "POST") {
            $reader = New-Object System.IO.StreamReader($request.InputStream, $request.ContentEncoding)
            $bodyStr = $reader.ReadToEnd()
            $reader.Close()
            $payload = $null
            try { $payload = $bodyStr | ConvertFrom-Json } catch {}
            $u = if ($payload -and $payload.username) { $payload.username.Trim().ToLower() } else { "" }
            $p = if ($payload -and $payload.password) { $payload.password.Trim() } else { "" }

            $uHash = if ($u) { Get-Sha256Hex $u } else { "" }
            $pHash = if ($p) { Get-Sha256Hex $p } else { "" }
            $valid = (($allowedUserHashes -contains $uHash) -or ($localUsers -contains $u)) -and
                     (($allowedPassHashes -contains $pHash) -or ($localPasses -contains $p))

            $response.ContentType = "application/json; charset=utf-8"
            $response.AddHeader("Access-Control-Allow-Origin", "*")
            if ($valid) {
                $response.StatusCode = 200
                $token = "local-admin-token-" + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                $respObj = @{ success = $true; token = $token; username = $u } | ConvertTo-Json -Compress
            } else {
                $response.StatusCode = 401
                $respObj = @{ message = "Invalid admin username or password" } | ConvertTo-Json -Compress
            }
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($respObj)
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            $response.Close()
            continue
        }

        # Other /api/* routes: return 404 so api.js cleanly uses IndexedDB/localStorage offline fallback
        if ($urlPath.StartsWith("/api")) {
            $response.StatusCode = 404
            $response.ContentType = "application/json; charset=utf-8"
            $response.AddHeader("Access-Control-Allow-Origin", "*")
            $json = [System.Text.Encoding]::UTF8.GetBytes('{"message":"Backend API offline in static mode"}')
            $response.ContentLength64 = $json.Length
            $response.OutputStream.Write($json, 0, $json.Length)
            $response.Close()
            continue
        }

        # Normalize relative path
        $cleanPath = $urlPath.TrimStart("/").Replace("/", "\")
        $localFile = [System.IO.Path]::Combine($docRoot, $cleanPath)

        if ([System.IO.File]::Exists($localFile)) {
            $ext = [System.IO.Path]::GetExtension($localFile).ToLower()
            $mime = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
            $response.ContentType = $mime
            $response.StatusCode = 200

            # CORS headers to avoid any browser blocking
            $response.AddHeader("Access-Control-Allow-Origin", "*")

            $bytes = [System.IO.File]::ReadAllBytes($localFile)
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $response.StatusCode = 404
            $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $urlPath")
            $response.ContentType = "text/plain"
            $response.ContentLength64 = $msg.Length
            $response.OutputStream.Write($msg, 0, $msg.Length)
        }
        $response.Close()
    } catch {
        # ignore client disconnect errors
    }
}
