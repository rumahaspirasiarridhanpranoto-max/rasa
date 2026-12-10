# Memulihkan RASA dari cadangan teknis

Berkas `.rasa` ada di Dropbox Rumah Aspirasi, folder `Cadangan RASA/Teknis`. Pembukanya **kunci pemulihan** milik master
(aplikasi RASA -> Pengaturan -> Kunci pemulihan). Kunci tidak disimpan di sini maupun di Dropbox.

Format: `RASA1` (5 byte) + IV (12 byte) + AES-256-GCM(zip). Kunci AES = SHA-256(kode huruf besar tanpa tanda hubung).

```python
# pip install cryptography ; python3 buka.py "data (terbaru).rasa" KODE keluaran.zip
import sys, hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
b = open(sys.argv[1], 'rb').read(); assert b[:5] == b'RASA1'
k = hashlib.sha256(sys.argv[2].replace('-', '').upper().encode()).digest()
open(sys.argv[3], 'wb').write(AESGCM(k).decrypt(b[5:17], b[17:], None))
```

`data.json` berisi: `tabel` (isi semua tabel), `auth_users` dan `auth_identities` (akun login beserta PIN yang sudah di-hash),
`bucket`, dan `skema` (kolom, kendala, indeks, fungsi, pemicu, view, kebijakan RLS, hak akses).
`foto-NNN.rasa` berisi foto/dokumen/suara dengan jalur `bucket/nama`.

Urutan pemulihan ke proyek Supabase baru: skema -> auth.users -> auth.identities -> tabel -> bucket & foto -> kebijakan RLS.
Lewati kolom yang dihitung otomatis (mis. `confirmed_at`, `identities.email`). Matikan pemicu saat mengisi tabel,
dan setel ulang urutan (identity) setelahnya. Warga lalu masuk dengan nomor & PIN yang sama.
