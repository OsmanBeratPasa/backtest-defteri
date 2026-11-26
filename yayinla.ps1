# Uygulamayı Cloudflare'e yayınlar (Workers statik dosyalar; proje adı: backtest-defteri).
# Kaynak: son commit (git archive HEAD) — çalışma klasöründeki commit edilmemiş/yarım değişiklikler yayına gitmez.
# veri/ git'te olmadığı için çalışma klasöründen alınır. test/, taslak/, belgeler ve betikler gitmez.
# İlk kullanımda bir kez: npx wrangler login   (tarayıcıda Cloudflare hesabınla izin verirsin)
# Kullanım: .\yayinla.ps1
$ErrorActionPreference = 'Stop'
$kok = $PSScriptRoot
$dist = Join-Path $kok 'dist'
$arsiv = Join-Path $kok 'dist-arsiv.tar'
if (Test-Path $dist) { Remove-Item -Recurse -Force $dist }
New-Item -ItemType Directory $dist | Out-Null
git -C $kok archive --format=tar -o $arsiv HEAD index.html replay.html gunluk.html favicon.svg ortak.js veri.js css js vendor
# Windows'un kendi tar'ı: Git Bash'in tar'ı "C:\..." yolunu uzak makine sanar ve sessizce boş dist bırakır.
& (Join-Path $env:SystemRoot 'System32\tar.exe') -xf $arsiv -C $dist
Remove-Item $arsiv
Copy-Item -Recurse (Join-Path $kok 'veri') (Join-Path $dist 'veri')
# Güvenlik: sayfalar çıkmadıysa yayınlama (boş site yüklenmesin).
foreach ($f in 'index.html','replay.html','js\gosterge\cekirdek.js') { if (-not (Test-Path (Join-Path $dist $f))) { throw "dist eksik: $f — yayın durduruldu" } }
# Cloudflare Pages artık Workers'ın parçası: yalnız statik dosyalardan oluşan bir Worker olarak yayınlanır.
npx --yes wrangler@4 deploy --assets $dist --name backtest-defteri --compatibility-date 2026-11-25
