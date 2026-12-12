# Totoro’yla Küçük Prens

Mei’yle ormanda yürü, 24 yıldızı topla ve *Küçük Prens*’i Totoro’dan Türkçe dinle. Sorunu yanıtlayınca Totoro masala kaldığı yerden devam eder.

![Mei ve ayçiçeği sepeti taşıyan Totoro, orman köprüsünün önünde](docs/river.jpg)

## Oyna

Node.js 22.13+ ve WebGL 2 destekli bir tarayıcı gerekir. `node server.mjs` komutunu çalıştırıp [oyunu aç](http://127.0.0.1:4173).

**WASD** ile yürü, **Boşluk** ile duraklat, **Q** ile soru sor.

## Canlı ses

Mac’te `Start-Live-Voice.command` dosyasını aç veya `node live.mjs` çalıştır. Kendi OpenAI API anahtarını terminale gir. API kullanımı ücretli olabilir.

## Geliştirme

- `node --test` testleri çalıştırır.
- `node standalone.mjs` tek dosyalık `Totoro-3D.html` sürümünü üretir.
- WebGL 2 sahneyi çizer. [Web3.js](https://github.com/web3/web3.js/tree/3ebb811b42473efe37c1a9c5f924d3258deefc13) orman yerleşimini ve yıldız kimliklerini belirler. [Lisanslar](public/vendor)
