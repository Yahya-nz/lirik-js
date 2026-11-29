# lirik.js

Lyric video "the cure" (Olivia Rodrigo) dalam bentuk kode yang diketik live di editor ala VS Code.

- **v4** (`/v4/`): versi utama. Reff akhir sampai "it'll never be the cure" yang kedua (3:45–4:24). Font Geist Mono; tiap huruf naik sambil menyala lavender lalu memutih; kata terakhir tiap baris serif italic; baris yang lewat jadi `// komentar` dan meredup.
- **v2** (`/v2/`): IDE dengan syntax highlight biasa, reff akhir lengkap (3:45–4:28).

Keduanya:
- Ketikannya manusiawi: cepat per kata, autocomplete di-Tab, sesekali salah ketik lalu backspace. Tetap pas dengan vokal per kata.
- Ada terminal yang nge-log tiap baris, kamera zoom yang ngikutin kursor, dan tanda tangan `//future` di akhir.
- Lirik + timestamp diambil dari LRCLIB saat pertama dibuka, lalu reff akhir dipilih otomatis.

## Jalankan
```bash
python3 -m http.server 5178
```
Jalankan dari folder ini, lalu buka http://localhost:5178 (otomatis ke v4) atau http://localhost:5178/v2/ di Chrome.

## Rekam
- Tekan **F** (fullscreen), lalu **ENTER**. Layar hitam 1 detik, lalu animasinya langsung jalan.
- Baris pertama reff muncul tepat 4 detik setelah layar hitam hilang, yaitu detik 3:45.6 di lagu. Jadi awal video = 3:41.6 di lagu. Pakai sound TikTok dan samakan di situ.
- Mau sinkron ke lagu yang diputar langsung? Di **E → Musik → Mulai rekam**, pilih "Tunggu SPASI", lalu tekan SPASI tepat saat baris pertama reff dinyanyikan.

## Tombol
`SPASI` play/pause · `ENTER` rekam · `E` pengaturan · `R` ulang · `F` fullscreen · `A` format (penuh / 9:16 / 16:9) · `C` kamera zoom · `[ / ]` geser timing 0,1 dtk · `←/→` mundur/maju 3 dtk · `Esc` keluar

## Struktur
- `js/core.js` — parser LRC, timing per kata, deteksi reff, pencarian LRCLIB
- `v2/ide.js` — renderer IDE v2
- `v2/app2.js` — logika bersama (jam, lirik, rekam, pengaturan); v4 memakainya lewat `window.LIRIK_PRESET`
- `v4/ide4.js` — renderer IDE v4
