# Totoro’yla Küçük Prens

Mei’yle ormanda yürü, 24 yıldızı topla ve *Küçük Prens*’i Totoro’dan Türkçe dinle. Sorun ekranda Mei’nin adıyla görünür. Totoro yanıtını verir, sen yürüyünce masala devam eder.

![Mei ve ayçiçeği sepeti taşıyan Totoro, orman köprüsünün önünde](docs/river.jpg)

## Oyna

Node.js 22.13+ ve WebGL 2 destekli bir tarayıcı gerekir. `node server.mjs` komutunu çalıştırıp [oyunu aç](http://127.0.0.1:4173).

**WASD** ile yürü, **Boşluk** ile duraklat. **Q**’ya bas, Totoro ellerini kulaklarına götürünce konuş. **T** ile yaz, **Esc** ile iptal et.

## Canlı ses

Mac’te `Start-Live-Voice.command` dosyasını aç veya `node live.mjs` çalıştır. OpenAI API anahtarını terminale gir. Anlatım ve yanıtlar aynı yapay zekâ sesini kullanır. Seslendirme ve soruları yazıya çevirme ücretlidir.

Canlı ses kapalıyken cihazda Türkçe erkek sesi yoksa oyun yavaş İngilizceye geçer. [Çocuklar için veri koruma gereklilikleri](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)

## Geliştirme

- `node --test` testleri çalıştırır.
- `node standalone.mjs` tek dosyalık `Totoro-3D.html` sürümünü üretir.
- WebGL 2 sahneyi çizer. [Web3.js](https://github.com/web3/web3.js/tree/3ebb811b42473efe37c1a9c5f924d3258deefc13) orman yerleşimini ve yıldız kimliklerini belirler. [Lisanslar](public/vendor)
