# Bilgi Akışı

Dikey (9:16) eğitici video akışı + AI içerik kalkanı + AI Bilgi Koçu.

## GitHub'a yükleme
1. github.com'da yeni bir repo aç, bu klasörün içindekileri yükle (public/, server.js, package.json, render.yaml).

## Render (ücretsiz) kurulum
1. render.com → New → **Web Service** → GitHub reposunu seç.
2. Runtime: Node · Build: `npm install` · Start: `npm start` · Plan: **Free**
3. Environment sekmesinde **GEMINI_API_KEY** ekle (https://aistudio.google.com/apikey adresinden ücretsiz alınır).
4. Deploy et, Render'ın verdiği linki aç.

Not: Ücretsiz planda site 15 dk kullanılmazsa uyur, ilk açılış ~30 sn sürebilir.
Örnek videolar `public/index.html` içindeki VIDEOS listesinde; kendi .mp4 bağlantılarınla değiştir.
