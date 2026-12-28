/**
 * Jembatan Ajarka Studio <-> halaman induk Ajarka (postMessage).
 *
 * Studio TIDAK pernah memegang token/cookie Ajarka: semua panggilan API dilakukan halaman induk.
 * Protokol (semua pesan berbentuk { type, ... }):
 *   Studio -> induk : studio:siap {versi}      editor siap menerima perintah
 *                     studio:termuat {id}       proyek selesai dimuat
 *                     studio:berubah            ada perubahan sejak simpan/muat terakhir
 *                     studio:simpan {id, sb3, projectJson}   hasil minta-simpan (sb3 = ArrayBuffer)
 *                     studio:galat {id, pesan}
 *   induk -> Studio : studio:halo               "listener saya baru terpasang" -> dijawab studio:siap bila siap
 *                     studio:muat {id, sb3}     muat proyek (ArrayBuffer .sb3)
 *                     studio:minta-simpan {id}  minta isi proyek saat ini
 * Mode lihat (guru): ?mode=lihat - pemutar saja, tanpa pengeditan.
 */
;(function () {
  'use strict'
  var CFG = window.STUDIO_CONFIG || { parentOrigins: [], blockedExtensions: [] }
  var GUI = window.GUI
  var params = new URLSearchParams(location.search)
  var lihat = params.get('mode') === 'lihat'
  if (lihat) document.body.classList.add('mode-lihat')
  var induk = null // origin induk yang sah, dikunci pada pesan pertama yang valid

  // Origin induk sah: sama persis dengan entri parentOrigins, atau cocok pola subdomain satu tingkat
  // "https://*.ajarka.com" (halaman mitra di <sub>.ajarka.com). Pola tidak mencakup domain induknya sendiri
  // dan subdomain cadangan (cdn, api, hub, ...): host itu bukan halaman mitra.
  function originSah(o) {
    for (var i = 0; i < CFG.parentOrigins.length; i++) {
      var p = CFG.parentOrigins[i]
      if (p === o) return true
      var bintang = p.indexOf('://*.')
      if (bintang > 0) {
        var skema = p.slice(0, bintang + 3)
        var akhiran = p.slice(bintang + 4) // ".ajarka.com"
        if (o.indexOf(skema) === 0 && o.slice(-akhiran.length) === akhiran) {
          var label = o.slice(skema.length, o.length - akhiran.length)
          var cadangan = (CFG.reservedSubdomains || []).indexOf(label) !== -1
          if (!cadangan && /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) return true
        }
      }
    }
    return false
  }
  var vm = null
  var berubah = false
  // Memuat proyek ikut memicu PROJECT_CHANGED (juga sesaat setelah selesai) - bukan perubahan oleh anak.
  var sedangMuat = false
  var muatSelesai = 0
  var JEDA_SETELAH_MUAT = 1000

  function kirim(pesan, transfer) {
    if (window.parent === window) return
    // studio:siap belum tahu induknya: tidak berisi data sensitif, boleh ke '*'.
    window.parent.postMessage(pesan, induk || '*', transfer || [])
  }

  // ---------- teks blok yang disamakan dengan materi ----------
  // Bundle Scratch menaruh tabel teks blok di window.Blockly.Msg.Msg dan mengisinya ulang tiap ganti bahasa. Kode Scratch
  // tidak diubah: hanya nilai yang ditulis ke kunci tertentu yang diganti. Tabel tidak ada = label resmi tetap dipakai.
  function pasangTeksBlok() {
    var tabel = window.Blockly && window.Blockly.Msg && window.Blockly.Msg.Msg
    if (!tabel) return
    Object.keys(CFG.blockText || {}).forEach(function (kunci) {
      var ganti = CFG.blockText[kunci]
      var nilai
      function terjemah(teks) {
        return Object.prototype.hasOwnProperty.call(ganti, teks) ? ganti[teks] : teks
      }
      nilai = terjemah(tabel[kunci])
      Object.defineProperty(tabel, kunci, {
        configurable: true,
        enumerable: true,
        get: function () { return nilai },
        set: function (teks) { nilai = terjemah(teks) },
      })
    })
  }
  pasangTeksBlok()

  // ---------- pasang editor ----------
  var app = document.getElementById('app')
  GUI.setAppElement(app)
  var state = new GUI.EditorState({ locale: 'id', isPlayerOnly: lihat })
  var root = GUI.createStandaloneRoot(state, app)
  root.render({
    canSave: false,
    canEditTitle: false,
    canShare: false,
    canRemix: false,
    canCreateNew: false,
    backpackVisible: false,
    showComingSoon: false,
    isPlayerOnly: lihat,
    onClickLogo: function () {},
  })

  function ambilVm() {
    var s = state.store.getState()
    return s && s.scratchGui && s.scratchGui.vm
  }

  // ---------- rapikan menu bar (simpan & bantuan ditangani Ajarka) ----------
  function rapikanMenu() {
    var sembunyi = CFG.hiddenMenus || []
    var item = document.querySelectorAll('[class*="menu-bar_menu-bar-item"]')
    for (var i = 0; i < item.length; i++) {
      if (sembunyi.indexOf(item[i].textContent.trim()) !== -1) item[i].classList.add('ajarka-sembunyi')
    }
  }
  new MutationObserver(rapikanMenu).observe(app, { childList: true, subtree: true })

  // ---------- blokir ekstensi terlarang ----------
  function pasangBlokirEkstensi(v) {
    var em = v.extensionManager
    if (!em || em.__ajarkaBlokir) return
    var asli = em.loadExtensionURL.bind(em)
    em.loadExtensionURL = function (id) {
      if (CFG.blockedExtensions.indexOf(id) !== -1) {
        return Promise.reject(new Error('Ekstensi ' + id + ' tidak tersedia di Ajarka Studio'))
      }
      return asli(id)
    }
    em.__ajarkaBlokir = true
  }

  // ---------- tunggu VM siap ----------
  var tunggu = setInterval(function () {
    vm = ambilVm()
    if (!vm) return
    clearInterval(tunggu)
    pasangBlokirEkstensi(vm)
    // Untuk uji & diagnosis di origin Studio saja (induk lintas-origin tidak bisa mengaksesnya).
    window.ajarkaStudio = { vm: vm, store: state.store }
    vm.on('PROJECT_CHANGED', function () {
      if (sedangMuat || Date.now() - muatSelesai < JEDA_SETELAH_MUAT) return
      if (berubah) return
      berubah = true
      kirim({ type: 'studio:berubah' })
    })
    kirim({ type: 'studio:siap', versi: window.STUDIO_VERSI || null, mode: lihat ? 'lihat' : 'edit' })
  }, 50)

  // ---------- thumbnail panggung (PNG 240x180) ----------
  function ambilThumbnail() {
    return new Promise(function (selesai) {
      var r = vm && vm.renderer
      if (!r || typeof r.requestSnapshot !== 'function') return selesai(null)
      var batas = setTimeout(function () { selesai(null) }, 1500)
      r.requestSnapshot(function (dataUrl) {
        var img = new Image()
        img.onload = function () {
          var c = document.createElement('canvas')
          c.width = 240
          c.height = 180
          c.getContext('2d').drawImage(img, 0, 0, 240, 180)
          c.toBlob(function (blob) {
            clearTimeout(batas)
            if (!blob) return selesai(null)
            blob.arrayBuffer().then(selesai, function () { selesai(null) })
          }, 'image/png')
        }
        img.onerror = function () { clearTimeout(batas); selesai(null) }
        img.src = dataUrl
      })
    })
  }

  // ---------- terima perintah dari induk ----------
  window.addEventListener('message', function (e) {
    if (!originSah(e.origin)) return
    if (e.source !== window.parent) return
    if (induk && e.origin !== induk) return
    induk = e.origin
    var m = e.data || {}
    // Induk yang listener-nya baru terpasang (mis. setelah hidrasi React) bisa melewatkan
    // studio:siap pertama. Ia menyapa dengan studio:halo; jawab siap bila VM sudah siap
    // (bila belum, studio:siap tetap terkirim saat VM siap).
    if (m.type === 'studio:halo') {
      if (vm) kirim({ type: 'studio:siap', versi: window.STUDIO_VERSI || null, mode: lihat ? 'lihat' : 'edit' })
      return
    }
    if (!vm) return kirim({ type: 'studio:galat', id: m.id, pesan: 'editor belum siap' })

    if (m.type === 'studio:muat') {
      sedangMuat = true
      vm.loadProject(m.sb3)
        .then(function () {
          sedangMuat = false
          muatSelesai = Date.now()
          berubah = false
          kirim({ type: 'studio:termuat', id: m.id })
        })
        .catch(function (err) {
          sedangMuat = false
          kirim({ type: 'studio:galat', id: m.id, pesan: 'gagal memuat proyek: ' + (err && err.message) })
        })
    } else if (m.type === 'studio:minta-simpan') {
      Promise.all([vm.saveProjectSb3().then(function (blob) { return blob.arrayBuffer() }), ambilThumbnail()])
        .then(function (hasil) {
          var buf = hasil[0]
          var thumb = hasil[1]
          berubah = false
          var transfer = thumb ? [buf, thumb] : [buf]
          kirim({ type: 'studio:simpan', id: m.id, sb3: buf, projectJson: vm.toJSON(), thumbnail: thumb }, transfer)
        })
        .catch(function (err) {
          kirim({ type: 'studio:galat', id: m.id, pesan: 'gagal menyimpan: ' + (err && err.message) })
        })
    }
  })
})()
