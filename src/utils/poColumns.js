// src/utils/poKirimColumns.js - VERSI BERSIH (NO TYPO)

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
  { key: 'kompensasiDiberikan', label: 'Kompensasi', excel: 'KOMPENSASI DIBERIKAN', type: 'status', width: 110 },
  { key: 'jenisKompensasi', label: 'Jenis Kompensasi', excel: 'JENIS KOMPENSASI', type: 'text', width: 140 },
  { key: 'jumlahKompensasi', label: 'Jumlah', excel: 'JUMLAH KOMPENSASI', type: 'number', width: 80 },
  { key: 'fotoKompensasi', label: 'Foto Kompensasi', excel: 'FOTO KOMPENSASI', type: 'url', width: 80 },
  { key: 'catatanKompensasi', label: 'Catatan', excel: 'CATATAN KOMPENSASI', type: 'text', width: 180 },
];

export const JENIS_KOMPENSASI = [
  'Stiker Chiller', 'Banner Kantin', 'Taplak Meja', 'Floor Mat',
  'Rak Display', 'Uang Tunai', 'Produk Gratis', 'Lainnya'
];

export const calculateAllTotalsKirim = (row) => {
  const uhtKeys = ['uhtCokelat', 'uhtCokelatLess', 'uhtStroberi', 'uhtVanila', 'uhtFullCream'];
  const botolKeys = ['botolStroberi', 'botolCokelat', 'botolMelon'];
  const yogurtKeys = ['yogurtOriginal', 'yogurtBlueberry', 'yogurtStrawberry'];
  const totalUHT = uhtKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
  const totalBotol = botolKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
  const totalYogurt = yogurtKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
  return { totalUHT, totalBotolCair: totalBotol, totalYogurt, totalQty: totalUHT + totalBotol + totalYogurt };
};

export const normalizeHeader = (header) => String(header || '').toLowerCase().trim().replace(/\s+/g, ' ');

export const buildPOKirimMapping = () => {
  const map = {};
  PO_KIRIM_COLUMNS.forEach(col => { map[normalizeHeader(col.excel)] = col.key; });
  return map;
};

export const parseTanggal = (str) => {
  if (!str) return null;
  if (str instanceof Date) return isNaN(str) ? null : str;

  if (typeof str === 'number' || (typeof str === 'string' && /^\d{5}(\.\d+)?$/.test(str.trim()))) {
    const serial = Number(str);
    if (!isNaN(serial) && serial >= 30000 && serial < 60000) {
      const ms = Math.round((serial - 25569) * 86400 * 1000);
      const d = new Date(ms);
      return isNaN(d) ? null : d;
    }
  }

  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split('/').map(Number);
    return new Date(y, m - 1, d);
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    return isNaN(d) ? null : d;
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
};

export const formatTanggal = (date) => {
  if (!date) return '-';
  if (date instanceof Date && !isNaN(date)) {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  }
  if (typeof date === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(date)) return date;
  const parsed = parseTanggal(date);
  if (parsed) return formatTanggal(parsed);
  return '-';
};

export const getNamaBulan = (date) => {
  const bulan = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  if (date instanceof Date && !isNaN(date)) return bulan[date.getMonth()];
  return '-';
};

export const formatCurrency = (val) => 'Rp ' + (Number(val) || 0).toLocaleString('id-ID');

export const hitungServiceLevel = (qtyOrder, qtyTerkirim) => {
  if (!qtyOrder || qtyOrder === 0) return 0;
  return Math.round((qtyTerkirim / qtyOrder) * 100);
};

export const getStatusTerkirim = (sl) => {
  if (sl >= 95) return { label: 'Excellent', color: '#10b981', bg: '#f0fdf4' };
  if (sl >= 80) return { label: 'Good', color: '#3b82f6', bg: '#eff6ff' };
  if (sl >= 60) return { label: 'Warning', color: '#f59e0b', bg: '#fef3c7' };
  return { label: 'Critical', color: '#ef4444', bg: '#fef2f2' };
};

export const tambahHari = (tanggalStr, hari) => {
  const tgl = parseTanggal(tanggalStr);
  if (!tgl) return null;
  const result = new Date(tgl);
  result.setDate(result.getDate() + hari);
  return result;
};

export const hitungSisaHari = (tanggalEndStr) => {
  const end = parseTanggal(tanggalEndStr);
  if (!end) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diffTime = end - today;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

export const makeMatchKey = (sekolah, kantin) => {
  const s = String(sekolah || '').toLowerCase().trim();
  const k = String(kantin || '').toLowerCase().trim();
  return `${s}|${k}`;
};
