# Uygulamayı Cloudflare Pages'e yayınlar (proje: backtest-defteri).
# Yalnız uygulama dosyaları gider: test/, taslak/, belgeler ve betikler gitmez.
# İlk kullanımda bir kez: npx wrangler login   (tarayıcıda Cloudflare hesabınla izin verirsin)
# Kullanım: .\yayinla.ps1
$ErrorActionPreference = 'Stop'
$kok = $PSScriptRoot
$dist = Join-Path $kok 'dist'
if (Test-Path $dist) { Remove-Item -Recurse -Force $dist }
New-Item -ItemType Directory $dist | Out-Null
foreach ($f in 'index.html', 'replay.html', 'gunluk.html', 'ortak.js', 'veri.js') { Copy-Item (Join-Path $kok $f) $dist }
foreach ($d in 'css', 'js', 'vendor', 'veri') { Copy-Item -Recurse (Join-Path $kok $d) (Join-Path $dist $d) }
npx --yes wrangler@4 pages deploy $dist --project-name backtest-defteri --branch main --commit-dirty=true
