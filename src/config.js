/**
 * Konfigurasi Studio. Di produksi file ini ditimpa saat deploy (lihat README):
 * parentOrigins = origin halaman Ajarka yang boleh menyematkan dan mengendalikan Studio.
 */
window.STUDIO_CONFIG = {
  /** Boleh pola subdomain satu tingkat, mis. 'https://*.ajarka.com' (halaman mitra <sub>.ajarka.com). */
  parentOrigins: ['https://ajarka.com', 'https://www.ajarka.com', 'https://*.ajarka.com', 'http://localhost:3000', 'http://localhost:3100', 'http://localhost:4102'],
  /** Subdomain yang tidak ikut pola di atas. Sama dengan SUBDOMAIN_CADANGAN di ajarka-web (www cocok persis di parentOrigins). */
  reservedSubdomains: ['www', 'api', 'app', 'admin', 'studio', 'hub', 'cdn', 'staging', 'mail', 'static', 'assets', 'mitra', 'ajarka', 'dashboard',
    // Unit Ajarka (Edu / Tech / Play) + nama grup umum: mirror SUBDOMAIN_CADANGAN ajarka-web + migrasi API 000101.
    'edu', 'tech', 'play', 'hiburan', 'fun', 'game', 'games', 'video', 'cerita', 'akun', 'auth', 'login', 'sso', 'pay', 'bayar', 'shop', 'toko', 'blog', 'berita', 'media', 'help', 'bantuan', 'docs', 'status', 'kamus', 'belajar', 'junior', 'live', 'ruang', 'grup', 'group', 'corp', 'karir', 'careers',
    // Infrastruktur: migrasi API 000168 (2026-12-27).
    'jenkins', 'turn', 'tira', 'live-baru', 'mcp', 'editor', 'api-staging', 'ns1', 'ns2', 'smtp', 'vpn', 'git', 'ci', 'grafana', 'db'],
  /** Ekstensi yang dimatikan: kamera (privasi anak) dan yang mengirim data ke server luar. */
  blockedExtensions: ['videoSensing', 'faceSensing', 'text2speech', 'translate', 'microbit', 'ev3', 'wedo2', 'boost', 'gdxfor'],
  /**
   * Teks blok yang disamakan dengan materi Ajarka: { KUNCI_SCRATCH: { 'terjemahan resmi': 'teks Ajarka' } }.
   * Hanya mengganti bila terjemahan resminya sama persis, jadi terjemahan baru dari Scratch tidak tertimpa diam-diam
   * (test/label-blok.mjs gagal bila itu terjadi). CONTROL_IF dipakai blok 'jika' dan 'jika ... jika tidak'.
   */
  blockText: { CONTROL_IF: { 'jika %1': 'jika %1 maka' } },
  /** Item menu bar Scratch yang disembunyikan (teks berbahasa Indonesia + Inggris). Simpan ditangani Ajarka. */
  hiddenMenus: ['Berkas', 'File', 'Tutorial', 'Tutorials', 'Debug', 'Pengaturan', 'Settings'],
}
