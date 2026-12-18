# What Remains · v7 · TouchDesigner

Hydra v7'nin (hydra-editor.js) TouchDesigner'daki karşılığı. Aynı 4:00 sahne, aynı zaman çizelgesi, aynı taşlar, toz, çizgiler ve aynı glitch/compose zinciri. 4800 × 800, üç duvar (U), kendi kendine döngüde oynar.

## Kurulum (bir kere)

1. `what-remains-td` klasörünü bilgisayarında bir yere koy (örnek: `C:\Users\arda2\Desktop\what-remains-td`).
2. TouchDesigner'ı aç (2023 veya daha yeni), **File > New**.
3. **Alt+T** ile Textport'u aç, şu satırı yapıştır (klasör yolunu kendi yolunla değiştir) ve Enter'a bas:

```
WR_ROOT = r'C:\Users\arda2\Desktop\what-remains-td'; exec(open(WR_ROOT + r'\build_what_remains.py', encoding='utf-8').read())
```

4. `/project1/what_remains` kurulur ve oynamaya başlar. Çıktı: içindeki **OUT** Null TOP'u (4800 × 800).
5. **File > Save As...** ile `.toe` olarak kaydet. Bundan sonra sadece .toe'yu açman yeterli (klasör yerinde kalmalı).

Lisans notu: TouchDesigner **Non-Commercial** lisansı en fazla 1280 × 1280 çözünürlüğe izin verir. Bu lisanstaysan `what_remains` üzerindeki **Resolution** ayarını `1200 x 200` yap, ya da kurmadan önce satırın başına `WR_RES = '1200x200'; ` ekle. Educational / Commercial lisansta 4800 × 800 çalışır.

## Kontroller (`what_remains` COMP'unu seç, parametre panelinde "What Remains" sayfası)

| Parametre | Ne yapar |
|---|---|
| Play | oynat / durdur |
| Loop 4:00 | 4:00'te başa döner (feedback temizlenir, Hydra'daki go(0) gibi) |
| Time (s) | şu anki saniye |
| Seek to + Go | o saniyeye atla. Örnek: 45 Arrival, 90 Marks, 165 Living, 195 climax, 220 Dissolution |
| Restart | baştan |
| Resolution | 4800×800 / 2400×400 / 1200×200 |
| Realtime clock | açık: duvar saatine göre oynar (projeksiyon). Kapalı: her kare tam 1/60 s (offline) |
| Show wall seams | duvar birleşim çizgilerini kırmızı gösterir |
| Stone spin speed | taşların kendi etrafında dönme hızı (1 = orijinal, 2 = iki kat) |
| Stone travel speed | taşların duvarlar arasında dolaşma hızı |
| Stone size | taş boyutu |
| Climax spin (3:00-3:34) | sadece climax'ta ekstra dönme (3 = climax'ta üç kat hızlı, öncesi/sonrası değişmez) |
| Hero stones size (Living) | Arrival'da tek tek gelen ilk 10 taş Living'de bu kat büyür (2:30'dan büyür, 3:44'te geri küçülür) |
| Glitch amount / Dust amount / Lines amount | glitch, toz ve çizgi miktarı |
| Record 4:00 movie | tam bir döngüyü `movie_out` ile kaydeder (gerçek zaman kapatılır, her kare çizilir, 4:00'te durur) |

Duvar başına çıktı: `wall_left`, `wall_centre`, `wall_right` (her biri 1600 × 800) üç projektöre ayrı ayrı gönderilebilir.

## Ağ (ne nerede)

- `clock` (Execute DAT): her karede `python/wr_td.py` → `wr_engine.py` çalışır. Zaman çizelgesi (`wr_timeline.py`, js/timeline.js'in birebir çevirisi) ve 240 taşın konumu, dönüşü, renk/afiş/çözülme durumu, ışık izleri hesaplanır.
- `data_*` (Script TOP): bu değerler 32-bit float dokulara yazılır. `data_fields` taş rölyefleri, `data_dust` 60.000 toz tanesi, `data_release` 72.000 çözülme parçacığı, `data_lines` Gleisdreieck çizgileri.
- `geo_stones`, `geo_dust`, `geo_release`, `geo_lines`, `geo_trails` + `mat_*` (GLSL MAT): instancing ile 3D dünya. Taşlar `atlas` (taslar PNG'lerinden) ile boyanır.
- `cam_left/centre/right`: izleyicinin yerinde, 90° yatay açı, köşelerde birleşir. Oda Living'de yavaşça döner.
- `render_l0..l2_*` (9 Render TOP) → `layer0` taşlar, `layer1` toz, `layer2` çizgiler + izler.
- Hydra zinciri: `o1` (izler, feedback), `o2` (toz, kıvrılan feedback = ipek), `o3` (boyalı taşlardan yükselen dikey renk çizgileri), `comp_stone` → `comp_light` / `comp_front` → `comp_mix` → `compose` (scanline, blok kırılma, RGB ayrışması, 9 saniyelik pulse, katmanlama, grade, fade) → `OUT`. Hydra'daki tek compose() dört adıma bölündü, çünkü bu TD sürümünde bir GLSL TOP en fazla 3 giriş alıyor. Matematik aynı.

`shaders/` klasöründeki GLSL dosyaları tarayıcı sürümündeki (js/*.js) shader'ların TD'ye çevrilmiş hali. Kurulum scripti bunları DAT'lara kopyalar. Bir shader'ı değiştirmek istersen DAT'ı TD içinde düzenlemen yeterli.

## Sorun olursa

- Textport'ta `[what remains]` ile başlayan satırlar her adımı yazar. Sonda "parameter warnings" varsa o satırları bana gönder.
- Bir GLSL MAT veya GLSL TOP kırmızı/hatalıysa: o node'u seç, Info (orta tık) içindeki derleme hatasını bana gönder.
