// src/utils/poKirimColumns.js
export const PO_KIRIM_COLUMNS = [
  { key: 'timestamp', label: 'Timestamp', excel: 'TIMESTAMP', type: 'datetime', width: 160 },
  { key: 'tanggal', label: 'Tanggal', excel: 'TANGGAL', type: 'date', width: 110 },
  { key: 'bulan', label: 'Bulan', excel: 'BULAN', type: 'text', width: 100 },
  { key: 'tahun', label: 'Tahun', excel: 'TAHUN', type: 'text', width: 80 },
  { key: 'userid', label: 'User ID', excel: 'USERID', type: 'text', width: 120 },
  { key: 'namaPersonil', label: 'Nama Personil', excel: 'NAMA PERSONIL', type: 'text', width: 150 },
  { key: 'role', label: 'Role', excel: 'ROLE', type: 'text', width: 120 },
  { key: 'area', label: 'Area', excel: 'AREA', type: 'text', width: 120 },
  { key: 'namaKantin', label: 'Nama Kantin', excel: 'NAMA KANTIN', type: 'text', width: 150 },
  { key: 'namaSekolah', label: 'Nama Sekolah', excel: 'NAMA SEKOLAH', type: 'text', width: 180 },
  { key: 'nomorPO', label: 'Nomor PO', excel: 'NOMOR PO', type: 'text', width: 130 },
  { key: 'tanggalPembuatanPO', label: 'Tgl Pembuatan PO', excel: 'TANGGAL PEMBUATAN PO', type: 'date', width: 130 },
  { key: 'uhtCokelat', label: 'UHT Cokelat', excel: 'Indomilk Kids UHT Cokelat', type: 'number', width: 90 },
  { key: 'uhtCokelatLess', label: 'UHT Cokelat Less Sugar', excel: 'Indomilk Kids UHT Cokelat Less Sugar', type: 'number', width: 90 },
  { key: 'uhtStroberi', label: 'UHT Stroberi', excel: 'Indomilk Kids UHT Stroberi', type: 'number', width: 90 },
  { key: 'uhtVanila', label: 'UHT Vanila', excel: 'Indomilk Kids UHT Vanila', type: 'number', width: 90 },
  { key: 'uhtFullCream', label: 'UHT Full Cream', excel: 'Indomilk Kids UHT Full Cream', type: 'number', width: 90 },
  { key: 'botolStroberi', label: 'Botol Stroberi', excel: 'Indomilk Kids Susu Botol Cair Stroberi', type: 'number', width: 90 },
  { key: 'botolCokelat', label: 'Botol Cokelat', excel: 'Indomilk Kids Susu Botol Cair Cokelat', type: 'number', width: 90 },
  { key: 'botolMelon', label: 'Botol Melon', excel: 'Indomilk Kids Susu Botol Cair Melon', type: 'number', width: 90 },
  { key: 'yogurtOriginal', label: 'Yogurt Original', excel: 'Indomilk Kids Yogurt Original', type: 'number', width: 90 },
  { key: 'yogurtBlueberry', label: 'Yogurt Blueberry', excel: 'Indomilk Kids Yogurt Blueberry', type: 'number', width: 90 },
  { key: 'yogurtStrawberry', label: 'Yogurt Strawberry', excel: 'Indomilk Kids Yogurt Strawberry', type: 'number', width: 90 },
  { key: 'tanggalPODatang', label: 'Tgl PO Datang', excel: 'TANGGAL PO DATANG', type: 'date', width: 130 },
  { key: 'tglFakturTerbit', label: 'Tgl Faktur', excel: 'TGL FAKTUR TERBIT', type: 'date', width: 130 },
  { key: 'fotoSuratJalan', label: 'Foto Surat Jalan', excel: 'FOTO SURAT JALAN', type: 'url', width: 80 },
  { key: 'fotoInvoice', label: 'Foto Invoice', excel: 'FOTO INVOICE', type: 'url', width: 80 },
  { key: 'nominalInvoice', label: 'Nominal Invoice', excel: 'NOMINAL INVOICE', type: 'currency', width: 130 },
  { key: 'fotoBuktiPembayaran', label: 'Foto Bukti Bayar', excel: 'FOTO BUKTI PEMBAYARAN', type: 'url', width: 80 },
  { key: 'fotoBarangPODiantar', label: 'Foto Barang Diantar', excel: 'FOTO BARANG PO DIANTAR', type: 'url', width: 80 },
  { key: 'totalUHT', label: 'Total UHT', excel: 'TOTAL Indomilk Kids UHT', type: 'number', width: 90 },
  { key: 'totalBotolCair', label: 'Total Botol', excel: 'TOTAL Indomilk Kids Botol Cair', type: 'number', width: 90 },
  { key: 'totalYogurt', label: 'Total Yogurt', excel: 'TOTAL Indomilk Kids Yogurt', type: 'number', width: 90 },
  { key: 'totalQty', label: 'Total Qty', excel: 'TOTAL QTY', type: 'number', width: 90 },
  { key: 'personilKirimPO', label: 'Personil Kirim PO', excel: 'PERSONIL KIRIM PO', type: 'text', width: 150 },
  { key: 'personilKirimKompensasi', label: 'Personil Kirim Kompensasi', excel: 'PERSONIL KIRIM KOMPENSASI', type: 'text', width: 180 },
  { key: 'kompensasiDiberikan', label: 'Kompensasi', excel: 'KOMPENSASI DIBERIKAN', type: 'status', width: 110 },
  { key: 'jenisKompensasi', label: 'Jenis Kompensasi', excel: 'JENIS KOMPENSASI', type: 'text', width: 140 },
  { key: 'jumlahKompensasi', label: 'Jumlah', excel: 'JUMLAH KOMPENSASI', type: 'number', width: 80 },
  { key: 'fotoKompensasi', label: 'Foto Kompensasi', excel: 'FOTO KOMPENSASI', type: 'url', width: 80 },
  { key: 'catatanKompensasi', label: 'Catatan', excel: 'CATATAN KOMPENSASI', type: 'text', width: 180 }
];

export const JENIS_KOMPENSASI = [
  'Stiker Chiller', 'Banner Kantin', 'Taplak Meja', 'Floor Mat',
  'Rak Display', 'Uang Tunai', 'Produk Gratis', 'Lainnya'
];

export const calculateAllTotalsKirim = function (row) {
  var uhtKeys = ['uhtCokelat', 'uhtCokelatLess', 'uhtStroberi', 'uhtVanila', 'uhtFullCream'];
  var botolKeys = ['botolStroberi', 'botolCokelat', 'botolMelon'];
  var yogurtKeys = ['yogurtOriginal', 'yogurtBlueberry', 'yogurtStrawberry'];
  var totalUHT = uhtKeys.reduce(function (s, k) { return s + (Number(row[k]) || 0); }, 0);
  var totalBotol = botolKeys.reduce(function (s, k) { return s + (Number(row[k]) || 0); }, 0);
  var totalYogurt = yogurtKeys.reduce(function (s, k) { return s + (Number(row[k]) || 0); }, 0);
  return { totalUHT: totalUHT, totalBotolCair: totalBotol, totalYogurt: totalYogurt, totalQty: totalUHT + totalBotol + totalYogurt };
};

export const normalizeHeader = function (header) {
  return String(header || '').toLowerCase().trim().replace(/\s+/g, ' ');
};

export const buildPOKirimMapping = function () {
  var map = {};
  PO_KIRIM_COLUMNS.forEach(function (col) { map[normalizeHeader(col.excel)] = col.key; });
  return map;
};

export const parseTanggal = function (str) {
  if (!str) return null;
  if (str instanceof Date) return isNaN(str) ? null : str;
  if (typeof str === 'number' || (typeof str === 'string' && /^\d{5}(\.\d+)?$/.test(str.trim()))) {
    var serial = Number(str);
    if (!isNaN(serial) && serial >= 30000 && serial < 60000) {
      var ms = Math.round((serial - 25569) * 86400 * 1000);
      var ds = new Date(ms);
      return isNaN(ds) ? null : ds;
    }
  }
  var s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    var a = s.split('-');
    return new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2]));
  }
  if (/^\d{4}\/\d{2}\/\d{2}$/.test(s)) {
    var b = s.split('/');
    return new Date(Number(b[0]), Number(b[1]) - 1, Number(b[2]));
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    var c = s.split('/');
    return new Date(Number(c[2]), Number(c[1]) - 1, Number(c[0]));
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
    var e = s.split('-');
    return new Date(Number(e[2]), Number(e[1]) - 1, Number(e[0]));
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    var dt2 = new Date(s);
    return isNaN(dt2) ? null : dt2;
  }
  var dt = new Date(s);
  return isNaN(dt) ? null : dt;
};

export const formatTanggal = function (date) {
  if (!date) return '-';
  if (date instanceof Date && !isNaN(date)) {
    var d = String(date.getDate()); if (d.length < 2) d = '0' + d;
    var m = String(date.getMonth() + 1); if (m.length < 2) m = '0' + m;
    var y = String(date.getFullYear());
    return d + '/' + m + '/' + y;
  }
  if (typeof date === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(date)) return date;
  var parsed = parseTanggal(date);
  if (parsed) return formatTanggal(parsed);
  return '-';
};

export const getNamaBulan = function (date) {
  var bulan = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  if (date instanceof Date && !isNaN(date)) return bulan[date.getMonth()];
  return '-';
};

export const formatCurrency = function (val) {
  return 'Rp ' + (Number(val) || 0).toLocaleString('id-ID');
};

export const hitungServiceLevel = function (qtyOrder, qtyTerkirim) {
  if (!qtyOrder || qtyOrder === 0) return 0;
  return Math.round((qtyTerkirim / qtyOrder) * 100);
};

export const getStatusTerkirim = function (sl) {
  if (sl >= 95) return { label: 'Excellent', color: '#10b981', bg: '#f0fdf4' };
  if (sl >= 80) return { label: 'Good', color: '#3b82f6', bg: '#eff6ff' };
  if (sl >= 60) return { label: 'Warning', color: '#f59e0b', bg: '#fef3c7' };
  return { label: 'Critical', color: '#ef4444', bg: '#fef2f2' };
};

export const tambahHari = function (tanggalStr, hari) {
  var tgl = parseTanggal(tanggalStr);
  if (!tgl) return null;
  var result = new Date(tgl);
  result.setDate(result.getDate() + hari);
  return result;
};

export const hitungSisaHari = function (tanggalEndStr) {
  var end = parseTanggal(tanggalEndStr);
  if (!end) return null;
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var diffTime = end - today;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

export const makeMatchKey = function (sekolah, kantin) {
  return String(sekolah || '').toLowerCase().trim() + '|' + String(kantin || '').toLowerCase().trim();
};

export const isSudahDatang = function (str) {
  var tgl = parseTanggal(str);
  if (!tgl) return false;
  var t = new Date(tgl); t.setHours(0, 0, 0, 0);
  var today = new Date(); today.setHours(0, 0, 0, 0);
  return t <= today;
};
