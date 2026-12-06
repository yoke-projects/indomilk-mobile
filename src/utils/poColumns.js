// src/utils/poColumns.js
export const PO_COLUMNS = [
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
  { key: 'uhtCokelat', label: 'Indomilk Kids UHT Cokelat', excel: 'Indomilk Kids UHT Cokelat', type: 'number', width: 90 },
  { key: 'uhtCokelatLess', label: 'Indomilk Kids UHT Cokelat Less Sugar', excel: 'Indomilk Kids UHT Cokelat Less Sugar', type: 'number', width: 90 },
  { key: 'uhtStroberi', label: 'Indomilk Kids UHT Stroberi', excel: 'Indomilk Kids UHT Stroberi', type: 'number', width: 90 },
  { key: 'uhtVanila', label: 'Indomilk Kids UHT Vanila', excel: 'Indomilk Kids UHT Vanila', type: 'number', width: 90 },
  { key: 'uhtFullCream', label: 'Indomilk Kids UHT Full Cream', excel: 'Indomilk Kids UHT Full Cream', type: 'number', width: 90 },
  { key: 'botolStroberi', label: 'Indomilk Kids Susu Botol Cair Stroberi', excel: 'Indomilk Kids Susu Botol Cair Stroberi', type: 'number', width: 90 },
  { key: 'botolCokelat', label: 'Indomilk Kids Susu Botol Cair Cokelat', excel: 'Indomilk Kids Susu Botol Cair Cokelat', type: 'number', width: 90 },
  { key: 'botolMelon', label: 'Indomilk Kids Susu Botol Cair Melon', excel: 'Indomilk Kids Susu Botol Cair Melon', type: 'number', width: 90 },
  { key: 'yogurtOriginal', label: 'Indomilk Kids Yogurt Original', excel: 'Indomilk Kids Yogurt Original', type: 'number', width: 90 },
  { key: 'yogurtBlueberry', label: 'Indomilk Kids Yogurt Blueberry', excel: 'Indomilk Kids Yogurt Blueberry', type: 'number', width: 90 },
  { key: 'yogurtStrawberry', label: 'Indomilk Kids Yogurt Strawberry', excel: 'Indomilk Kids Yogurt Strawberry', type: 'number', width: 90 },
  { key: 'fotoSuratPO', label: 'Foto Surat PO', excel: 'FOTO SURAT PO', type: 'url', width: 80 },
  { key: 'estimasiPengiriman', label: 'Estimasi Pengiriman', excel: 'ESTIMASI PENGIRIMAN BARANG', type: 'date', width: 130 },
];

export const calculateAllTotals = (row) => {
  const uhtKeys = ['uhtCokelat', 'uhtCokelatLess', 'uhtStroberi', 'uhtVanila', 'uhtFullCream'];
  const botolKeys = ['botolStroberi', 'botolCokelat', 'botolMelon'];
  const yogurtKeys = ['yogurtOriginal', 'yogurtBlueberry', 'yogurtStrawberry'];
  const totalUHT = uhtKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
  const totalBotol = botolKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
  const totalYogurt = yogurtKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
  const totalQty = totalUHT + totalBotol + totalYogurt;
  return { totalUHT, totalBotolCair: totalBotol, totalYogurt, totalQty };
};

export const buildPOMapping = () => {
  const map = {};
  PO_COLUMNS.forEach(col => { map[normalizeHeader(col.excel)] = col.key; });
  return map;
};

export const normalizeHeader = (header) => String(header || '').toLowerCase().trim().replace(/\s+/g, ' ');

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
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) { const [d, m, y] = s.split('/').map(Number); return new Date(y, m - 1, d); }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) { const d = new Date(s); return isNaN(d) ? null : d; }
  const d = new Date(s);
  return isNaN(d) ? null : d;
};

export const formatTanggal = (date) => {
  if (!date) return '-';
  if (date instanceof Date && !isNaN(date)) {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return ${d}//;
  }
  if (typeof date === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(date)) return date;
  const parsed = parseTanggal(date);
  if (parsed) return formatTanggal(parsed);
  return date;
};

export const getNamaBulan = (date) => {
  const bulan = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  if (date instanceof Date && !isNaN(date)) return bulan[date.getMonth()];
  return '-';
};

export const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
};

export const parseInputDate = (str) => {
  if (!str) return null;
  const d = new Date(str);
  return isNaN(d) ? null : d;
};

export const PO_IMAGE_TO_LINK_MAPPING = { imgFotoSuratPO: 'fotoSuratPO' };
