// src/components/InputKirim.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    Box, Typography, Button, TextField, Card, CardContent,
    Chip, CircularProgress, Alert, Grid, Dialog, DialogTitle,
    DialogContent, DialogActions, LinearProgress, IconButton,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Select, MenuItem, InputLabel, FormControl
} from '@mui/material';
import {
    LocalShipping as TruckIcon,
    Close as CloseIcon,
    Pending as PendingIcon,
    Warning as WarningIcon,
    CheckCircle as CheckCircleIcon,
    Search as SearchIcon,
    Save as SaveIcon,
    PhotoCamera as CameraIcon,
    Photo as GalleryIcon,
    ZoomIn as ZoomInIcon,
    History as HistoryIcon
} from '@mui/icons-material';
import { ref, onValue, push, set } from 'firebase/database';
import { db } from '../firebase';
import { uploadToCloudinary } from '../utils/cloudinary';
import { useAuth } from '../context/AuthContext';
import {
    calculateAllTotalsKirim,
    formatTanggal,
    parseTanggal,
    formatCurrency
} from '../utils/poKirimColumns';

/* ================= KOMPRES GAMBAR ================= */
const compressImage = (file, maxWidth = 800, quality = 0.6) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width, height = img.height;
                if (width > maxWidth) { height = (height * maxWidth) / width; width = maxWidth; }
                canvas.width = width; canvas.height = height;
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                canvas.toBlob((blob) => {
                    if (blob) resolve(new File([blob], file.name, { type: 'image/jpeg' }));
                    else reject(new Error('Kompresi gagal'));
                }, 'image/jpeg', quality);
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

/* ================= WARNA ================= */
const BLUE = '#0054A6', BLUE_DARK = '#003d7a';
const GREEN = '#10B981', ORANGE = '#F59E0B', RED = '#EF4444';

/* ================= DEFINISI PRODUK ================= */
const PRODUCT_KEYS = [
    { key: 'uhtCokelat', label: 'UHT Cokelat', group: 'UHT' },
    { key: 'uhtCokelatLess', label: 'UHT Cokelat Less', group: 'UHT' },
    { key: 'uhtStroberi', label: 'UHT Stroberi', group: 'UHT' },
    { key: 'uhtVanila', label: 'UHT Vanila', group: 'UHT' },
    { key: 'uhtFullCream', label: 'UHT Full Cream', group: 'UHT' },
    { key: 'botolStroberi', label: 'Botol Stroberi', group: 'Botol' },
    { key: 'botolCokelat', label: 'Botol Cokelat', group: 'Botol' },
    { key: 'botolMelon', label: 'Botol Melon', group: 'Botol' },
    { key: 'yogurtOriginal', label: 'Yogurt Original', group: 'Yogurt' },
    { key: 'yogurtBlueberry', label: 'Yogurt Blueberry', group: 'Yogurt' },
    { key: 'yogurtStrawberry', label: 'Yogurt Strawberry', group: 'Yogurt' },
];

/* ================= FORMAT ANGKA (tanpa padding nol) ================= */
const formatAngka = (val) => {
    const num = Number(val);
    if (isNaN(num)) return '0';
    return String(num);
};

/* ================= NORMALIZE NOMOR PO ================= */
const normPO = (v) => String(v || '').trim().toLowerCase();

/* ================= CEK SUDAH DATANG ================= */
const isSudahDatang = (str) => {
    if (!str || String(str).trim() === '') return false;
    const tgl = parseTanggal(str);
    if (!tgl) return false;
    const t = new Date(tgl); t.setHours(0, 0, 0, 0);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return t <= today;
};

/* ================= MATCH KIRIM KE PO ================= */
const matchKirim = (po, k) => {
    if (k.poDataId && po.id && k.poDataId === po.id) return true;
    const a = normPO(k.nomorPO), b = normPO(po.nomorPO);
    return !!(a && b && a === b);
};

/* ================= HITUNG TOTAL TERKIRIM PER PO (akumulasi) ================= */
const getTotalTerkirimByPO = (po, poKirimList) => {
    const allRecords = poKirimList.filter(k => matchKirim(po, k));
    const datangRecords = allRecords.filter(r => isSudahDatang(r.tanggalPODatang));
    const totals = { totalQty: 0 };
    PRODUCT_KEYS.forEach(p => { totals[p.key] = 0; });

    datangRecords.forEach(r => {
        let qtyFromProducts = 0;
        PRODUCT_KEYS.forEach(p => {
            const val = Number(r[p.key]) || 0;
            totals[p.key] += val;
            qtyFromProducts += val;
        });
        const hasTotalQty = r.totalQty !== undefined && r.totalQty !== null && String(r.totalQty).trim() !== '';
        totals.totalQty += hasTotalQty ? (Number(r.totalQty) || 0) : qtyFromProducts;
    });

    return { totals, records: datangRecords, count: datangRecords.length };
};

/* ================= HITUNG SISA ================= */
const getSisaQty = (po, totalTerkirim) => {
    const sisa = {};
    PRODUCT_KEYS.forEach(p => {
        const orderQty = Number(po[p.key]) || 0;
        const kirimQty = totalTerkirim[p.key] || 0;
        sisa[p.key] = Math.max(0, orderQty - kirimQty);
    });
    sisa.totalQty = Object.values(sisa).reduce((sum, v) => sum + v, 0);
    return sisa;
};

export default function InputKirim() {
    const { user } = useAuth();
    const [poData, setPoData] = useState([]);
    const [poKirimData, setPoKirimData] = useState([]);
    const [daftarUser, setDaftarUser] = useState([]); // ✅ BARU: daftar user untuk dropdown
    const [loadingUser, setLoadingUser] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('belum');
    const [search, setSearch] = useState('');
    const [previewImage, setPreviewImage] = useState(null);
    const [formOpen, setFormOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [selectedPO, setSelectedPO] = useState(null);
    const [formData, setFormData] = useState({});
    const [uploading, setUploading] = useState({});
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    /* ================= FETCH DATA DARI 2 NODE + USERS ================= */
    useEffect(() => {
        setLoading(true);
        const userArea = user?.area;

        const unsubPO = onValue(ref(db, 'po_data'), (snap) => {
            const d = snap.val();
            const list = d ? Object.keys(d).map(k => ({ id: k, ...d[k] })) : [];
            const filtered = userArea ? list.filter(p => p.area === userArea) : list;
            setPoData(filtered);
        }, (err) => { console.error(err); setError('Gagal memuat PO.'); setLoading(false); });

        const unsubKirim = onValue(ref(db, 'po_kirim_data'), (snap) => {
            const d = snap.val();
            const list = d ? Object.keys(d).map(k => ({ id: k, ...d[k] })) : [];
            const filtered = userArea ? list.filter(k => k.area === userArea) : list;
            setPoKirimData(filtered);
            setLoading(false);
        }, (err) => { console.error(err); setError('Gagal memuat data kirim.'); setLoading(false); });

        // ✅ Fetch daftar user dari Firebase node 'users'
        const unsubUsers = onValue(ref(db, 'users'), (snap) => {
            const data = snap.val();
            const list = data ? Object.keys(data).map(uid => ({ uid, ...(data[uid] || {}) })) : [];
            // Tambah user login jika belum ada
            const loginUid = user?.uid || user?.userid || '';
            if (loginUid && !list.some(u => u.uid === loginUid)) {
                list.unshift({
                    uid: loginUid,
                    userid: user?.userid || loginUid,
                    nama: user?.nama || user?.namaPersonil || '',
                    role: user?.role || '',
                    area: user?.area || '',
                    region: user?.region || '',
                });
            }
            list.sort((a, b) => String(a.nama || a.namaPersonil || '').localeCompare(String(b.nama || b.namaPersonil || '')));
            setDaftarUser(list);
            setLoadingUser(false);
        }, (err) => {
            console.error('Gagal fetch users:', err);
            setDaftarUser([]);
            setLoadingUser(false);
        });

        return () => { unsubPO(); unsubKirim(); unsubUsers(); };
    }, [user?.area, user]);

    /* ================= AUTO-FILL SAAT USER ID DIPILIH ================= */
    const handleUserIdChange = (e) => {
        const uid = e.target.value;
        const u = daftarUser.find(x => x.uid === uid);
        if (u) {
            setFormData(p => ({
                ...p,
                userid: u.userid || u.uid,
                namaPersonil: u.nama || u.namaPersonil || '',
                role: u.role || '',
                area: u.area || '',
                region: u.region || '',
            }));
        } else {
            setFormData(p => ({ ...p, userid: '', namaPersonil: '', role: '', area: '', region: '' }));
        }
    };

    /* ================= KATEGORISASI PO (3 TAB) ================= */
    const categorizedPOs = useMemo(() => {
        const belum = [];
        const partial = [];
        const full = [];

        poData.forEach(po => {
            const { totals, records, count } = getTotalTerkirimByPO(po, poKirimData);
            const orderTotals = calculateAllTotalsKirim(po);
            const sisa = getSisaQty(po, totals);

            const poWithInfo = {
                ...po,
                orderTotals,
                totalTerkirim: totals,
                totalSisa: sisa,
                kirimCount: count,
                kirimRecords: records,
            };

            if (count === 0) {
                belum.push(poWithInfo);
            } else if (totals.totalQty >= orderTotals.totalQty && orderTotals.totalQty > 0) {
                full.push(poWithInfo);
            } else {
                partial.push(poWithInfo);
            }
        });

        const sortFn = (a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0);
        return {
            belum: belum.sort(sortFn),
            partial: partial.sort(sortFn),
            full: full.sort(sortFn),
        };
    }, [poData, poKirimData]);

    const currentList = categorizedPOs[activeTab] || [];
    const filteredList = useMemo(() => {
        if (!search.trim()) return currentList;
        const q = search.toLowerCase().trim();
        return currentList.filter(p =>
            (p.nomorPO || '').toLowerCase().includes(q) ||
            (p.namaSekolah || '').toLowerCase().includes(q) ||
            (p.namaKantin || '').toLowerCase().includes(q)
        );
    }, [currentList, search]);

    const stats = useMemo(() => ({
        belum: categorizedPOs.belum.length,
        partial: categorizedPOs.partial.length,
        full: categorizedPOs.full.length,
    }), [categorizedPOs]);

    /* ================= OPEN FORM / HISTORY ================= */
    const openForm = (po) => {
        if (activeTab === 'full') {
            setSelectedPO(po);
            setHistoryOpen(true);
            return;
        }
        if (activeTab === 'partial') {
            setSelectedPO(po);
            setHistoryOpen(true);
            return;
        }
        // Tab Belum: langsung buka form
        const firstRecord = po.kirimRecords.length > 0 ? po.kirimRecords[0] : null;
        const existingTglFaktur = firstRecord?.tglFakturTerbit || '';

        setSelectedPO(po);
        setFormData({
            userid: '', // ✅ Default kosong, wajib pilih
            namaPersonil: '',
            role: '',
            area: '',
            region: '',
            tanggalPODatang: '',
            tglFakturTerbit: existingTglFaktur,
            nominalInvoice: '',
            fotoSuratJalan: '',
            fotoInvoice: '',
            fotoBuktiPembayaran: '',
            fotoBarangPODiantar: '',
            ...po.totalSisa,
        });
        setMessage({ type: '', text: '' });
        setFormOpen(true);
    };

    const openFormFromHistory = () => {
        setHistoryOpen(false);
        const firstRecord = selectedPO.kirimRecords.length > 0 ? selectedPO.kirimRecords[0] : null;
        const existingTglFaktur = firstRecord?.tglFakturTerbit || '';

        setFormData({
            userid: '',
            namaPersonil: '',
            role: '',
            area: '',
            region: '',
            tanggalPODatang: '',
            tglFakturTerbit: existingTglFaktur,
            nominalInvoice: '',
            fotoSuratJalan: '',
            fotoInvoice: '',
            fotoBuktiPembayaran: '',
            fotoBarangPODiantar: '',
            ...selectedPO.totalSisa,
        });
        setMessage({ type: '', text: '' });
        setFormOpen(true);
    };

    /* ================= HANDLERS ================= */
    const handleFormChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    const handleNumber = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value.replace(/\D/g, '') }));

    const handleUploadFoto = async (e, field) => {
        const f = e.target.files[0];
        if (!f) return;
        if (!f.type.startsWith('image/')) { setMessage({ type: 'error', text: 'File harus gambar.' }); return; }
        if (f.size > 10 * 1024 * 1024) { setMessage({ type: 'error', text: 'Maksimal 10MB.' }); return; }
        setUploading(p => ({ ...p, [field]: 0 }));
        try {
            const compressed = await compressImage(f, 800, 0.6);
            const url = await uploadToCloudinary(compressed, pr => setUploading(p => ({ ...p, [field]: pr })));
            setFormData(prev => ({ ...prev, [field]: url }));
            setMessage({ type: 'success', text: 'Foto berhasil diupload!' });
        } catch (err) {
            setMessage({ type: 'error', text: 'Upload gagal: ' + err.message });
        } finally {
            setUploading(p => { const s = { ...p }; delete s[field]; return s; });
        }
    };

    const delImage = (field) => setFormData(prev => ({ ...prev, [field]: '' }));

    /* ================= VALIDASI MANDATORY ================= */
    const validateForm = () => {
        const errors = [];
        if (!formData.userid) {
            errors.push('User ID wajib dipilih');
        }
        if (!formData.tanggalPODatang) {
            errors.push('Tanggal PO Datang wajib diisi');
        }
        if (!formData.tglFakturTerbit || formData.tglFakturTerbit.trim() === '') {
            errors.push('Tanggal Faktur Terbit wajib diisi');
        }
        if (!formData.nominalInvoice || formData.nominalInvoice.trim() === '' || Number(formData.nominalInvoice) === 0) {
            errors.push('Nominal Invoice wajib diisi');
        }
        const fotoFields = [
            { key: 'fotoSuratJalan', label: 'Foto Surat Jalan' },
            { key: 'fotoInvoice', label: 'Foto Invoice' },
            { key: 'fotoBuktiPembayaran', label: 'Foto Bukti Pembayaran' },
            { key: 'fotoBarangPODiantar', label: 'Foto Barang Diantar' }
        ];
        fotoFields.forEach(f => {
            if (!formData[f.key] || formData[f.key].trim() === '') {
                errors.push(`${f.label} wajib diupload`);
            }
        });
        return errors;
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage({ type: '', text: '' });

        const errors = validateForm();
        if (errors.length > 0) {
            setMessage({ type: 'error', text: errors.join('. ') + '.' });
            setSaving(false);
            return;
        }

        try {
            let totalQty = 0;
            PRODUCT_KEYS.forEach(p => { totalQty += Number(formData[p.key]) || 0; });

            const dataToSave = {
                poDataId: selectedPO.id,
                userid: formData.userid, // ✅ Pakai userid yang dipilih dari dropdown
                personilKirimPO: formData.namaPersonil || '-', // ✅ Dari auto-fill
                namaPersonil: selectedPO.namaPersonil || '',
                role: formData.role || selectedPO.role || '',
                area: formData.area || selectedPO.area || '',
                region: formData.region || selectedPO.region || '',
                namaSekolah: selectedPO.namaSekolah || '',
                namaKantin: selectedPO.namaKantin || '',
                nomorPO: selectedPO.nomorPO || '',
                tanggal: selectedPO.tanggal || '',
                bulan: selectedPO.bulan || '',
                tahun: selectedPO.tahun || '',
                tanggalPembuatanPO: selectedPO.tanggalPembuatanPO || '',
                tanggalPODatang: formData.tanggalPODatang,
                tglFakturTerbit: formData.tglFakturTerbit,
                nominalInvoice: formData.nominalInvoice ? Number(formData.nominalInvoice) : 0,
                fotoSuratJalan: formData.fotoSuratJalan,
                fotoInvoice: formData.fotoInvoice,
                fotoBuktiPembayaran: formData.fotoBuktiPembayaran,
                fotoBarangPODiantar: formData.fotoBarangPODiantar,
                ...PRODUCT_KEYS.reduce((acc, p) => { acc[p.key] = Number(formData[p.key]) || 0; return acc; }, {}),
                totalUHT: ['uhtCokelat','uhtCokelatLess','uhtStroberi','uhtVanila','uhtFullCream']
                    .reduce((sum, k) => sum + (Number(formData[k]) || 0), 0),
                totalBotolCair: ['botolStroberi','botolCokelat','botolMelon']
                    .reduce((sum, k) => sum + (Number(formData[k]) || 0), 0),
                totalYogurt: ['yogurtOriginal','yogurtBlueberry','yogurtStrawberry']
                    .reduce((sum, k) => sum + (Number(formData[k]) || 0), 0),
                totalQty,
                timestamp: new Date().toISOString(),
            };

            const newRef = push(ref(db, 'po_kirim_data'));
            await set(newRef, dataToSave);

            setMessage({ type: 'success', text: 'Pengiriman berhasil dicatat!' });
            setTimeout(() => { setFormOpen(false); setSelectedPO(null); setFormData({}); }, 1000);
        } catch (err) {
            setMessage({ type: 'error', text: 'Gagal: ' + err.message });
        } finally {
            setSaving(false);
        }
    };

    /* ================= UPLOAD WIDGET ================= */
    const UploadFoto = ({ field, label }) => (
        <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75, textAlign: 'center' }}>
                {label} <span style={{ color: RED }}>*</span>
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    <CameraIcon sx={{ fontSize: 18 }} />Kamera
                    <input type="file" hidden accept="image/*" capture="environment" onChange={(e) => handleUploadFoto(e, field)} />
                </label>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    <GalleryIcon sx={{ fontSize: 18 }} />Galeri
                    <input type="file" hidden accept="image/*" onChange={(e) => handleUploadFoto(e, field)} />
                </label>
            </Box>
            {uploading[field] !== undefined && (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                    <CircularProgress size={14} sx={{ color: BLUE }} />
                    <Typography sx={{ fontSize: 10, color: BLUE }}>Upload {uploading[field]}%</Typography>
                </Box>
            )}
            {formData[field] && (
                <Box sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', maxWidth: 200, mx: 'auto', border: '1px solid #E8ECF1', cursor: 'pointer' }} onClick={() => setPreviewImage(formData[field])}>
                    <img src={formData[field]} alt={label} style={{ width: '100%', maxHeight: 120, objectFit: 'cover', display: 'block' }} />
                    <Box sx={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 0.5 }}>
                        <Box sx={{ background: 'rgba(0,84,166,0.9)', color: '#fff', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.3 }}><ZoomInIcon sx={{ fontSize: 12 }} /> Lihat</Box>
                        <button type="button" onClick={(e) => { e.stopPropagation(); delImage(field); }} style={{ background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>Hapus</button>
                    </Box>
                </Box>
            )}
        </Box>
    );

    /* ================= RENDER HELPERS ================= */
    const renderSisaBar = (po) => {
        const order = po.orderTotals.totalQty || 0;
        const terkirim = po.totalTerkirim.totalQty || 0;
        const pct = order > 0 ? Math.round((terkirim / order) * 100) : 0;
        const color = pct === 100 ? GREEN : pct === 0 ? RED : ORANGE;
        return (
            <Box sx={{ width: '100%', minWidth: 100 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography sx={{ fontSize: 10, fontWeight: 600, color }}>{pct}%</Typography>
                    <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>{formatAngka(terkirim)}/{formatAngka(order)}</Typography>
                </Box>
                <LinearProgress variant="determinate" value={pct} sx={{ height: 6, borderRadius: 3, bgcolor: '#F3F4F6', '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 3 } }} />
            </Box>
        );
    };

    if (loading) {
        return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress size={32} sx={{ color: BLUE }} /></Box>;
    }

    return (
        <Box sx={{ width: '100%', maxWidth: '100%' }}>
            {/* Header */}
            <Box sx={{ mb: 2 }}>
                <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.25 }}>Input Kiriman</Typography>
                <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Input pengiriman PO - Area {user?.area || '-'}</Typography>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
            {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}

            {/* 3 TABS */}
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                <Button onClick={() => setActiveTab('belum')} sx={{ flex: 1, textTransform: 'none', fontSize: 12, fontWeight: 600, py: 1, borderRadius: 999, bgcolor: activeTab === 'belum' ? RED : 'white', color: activeTab === 'belum' ? 'white' : RED, border: '1px solid', borderColor: activeTab === 'belum' ? RED : '#E8ECF1' }}>
                    Belum Dikirim ({stats.belum})
                </Button>
                <Button onClick={() => setActiveTab('partial')} sx={{ flex: 1, textTransform: 'none', fontSize: 12, fontWeight: 600, py: 1, borderRadius: 999, bgcolor: activeTab === 'partial' ? ORANGE : 'white', color: activeTab === 'partial' ? 'white' : ORANGE, border: '1px solid', borderColor: activeTab === 'partial' ? ORANGE : '#E8ECF1' }}>
                    Dikirim Sebagian ({stats.partial})
                </Button>
                <Button onClick={() => setActiveTab('full')} sx={{ flex: 1, textTransform: 'none', fontSize: 12, fontWeight: 600, py: 1, borderRadius: 999, bgcolor: activeTab === 'full' ? GREEN : 'white', color: activeTab === 'full' ? 'white' : GREEN, border: '1px solid', borderColor: activeTab === 'full' ? GREEN : '#E8ECF1' }}>
                    Dikirim Sepenuhnya ({stats.full})
                </Button>
            </Box>

            {/* Search */}
            <Card sx={{ mb: 2, borderRadius: 2, border: '1px solid #E8ECF1' }}>
                <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <TextField fullWidth size="small" placeholder="Cari nomor PO, sekolah, atau kantin..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 999, fontSize: 12 } }} InputProps={{ startAdornment: <SearchIcon sx={{ color: '#8B95A5', fontSize: 18, mr: 0.5 }} /> }} />
                </CardContent>
            </Card>

            {/* Info */}
            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2, border: '1px solid #BFDBFE' }}>
                <Typography sx={{ fontSize: 10, color: '#1E40AF', lineHeight: 1.5 }}>
                    {activeTab === 'belum' && '📦 PO yang belum ada record pengiriman. Klik untuk input pengiriman pertama.'}
                    {activeTab === 'partial' && '⚠️ PO yang sudah ada pengiriman tapi qty belum penuh. Klik untuk lihat history + input tambahan (akumulasi).'}
                    {activeTab === 'full' && '✅ PO yang qty terkirim = qty order. Klik untuk lihat history.'}
                </Typography>
            </Box>

            {/* List PO */}
            {filteredList.length === 0 ? (
                <Card sx={{ borderRadius: 2, border: '1px solid #E8ECF1' }}>
                    <CardContent sx={{ p: 4, textAlign: 'center' }}>
                        <Typography sx={{ fontSize: 13, color: '#8B95A5' }}>
                            {search ? 'Tidak ada PO yang cocok.' : `Tidak ada PO di kategori "${activeTab === 'belum' ? 'Belum Dikirim' : activeTab === 'partial' ? 'Dikirim Sebagian' : 'Dikirim Sepenuhnya'}".`}
                        </Typography>
                    </CardContent>
                </Card>
            ) : (
                filteredList.map((po) => {
                    const order = po.orderTotals.totalQty || 0;
                    const terkirim = po.totalTerkirim.totalQty || 0;
                    const sisa = po.totalSisa.totalQty || 0;
                    return (
                        <Card
                            key={po.id}
                            onClick={() => openForm(po)}
                            sx={{
                                borderRadius: 2, border: '1px solid #E8ECF1', mb: 1.5,
                                cursor: 'pointer', transition: 'all 0.2s',
                                '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)', transform: 'translateY(-1px)' },
                            }}
                        >
                            <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Typography sx={{ fontSize: 13, fontWeight: 700, color: BLUE, mb: 0.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {po.nomorPO || '-'}
                                        </Typography>
                                        <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#1A1A1A' }}>{po.namaSekolah || '-'}</Typography>
                                        <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>
                                            {po.namaKantin || '-'} • {formatTanggal(po.tanggal)}
                                        </Typography>
                                        {po.kirimCount > 0 && (
                                            <Typography sx={{ fontSize: 10, color: GREEN, mt: 0.25, fontWeight: 600 }}>
                                                📦 {po.kirimCount}x pengiriman • Terakhir: {formatTanggal(po.kirimRecords[po.kirimRecords.length - 1]?.tanggalPODatang)}
                                            </Typography>
                                        )}
                                    </Box>
                                    <Box sx={{ ml: 1, flexShrink: 0 }}>
                                        {activeTab === 'full' ? (
                                            <Chip icon={<CheckCircleIcon sx={{ fontSize: 14 }} />} label="Full" size="small" sx={{ height: 22, fontSize: 10, fontWeight: 700, bgcolor: '#D1FAE5', color: '#065F46', borderRadius: 2 }} />
                                        ) : activeTab === 'partial' ? (
                                            <Chip icon={<WarningIcon sx={{ fontSize: 14 }} />} label="Partial" size="small" sx={{ height: 22, fontSize: 10, fontWeight: 700, bgcolor: '#FEF3C7', color: '#92400E', borderRadius: 2 }} />
                                        ) : (
                                            <Chip icon={<PendingIcon sx={{ fontSize: 14 }} />} label="Belum" size="small" sx={{ height: 22, fontSize: 10, fontWeight: 700, bgcolor: '#FEE2E2', color: '#991B1B', borderRadius: 2 }} />
                                        )}
                                    </Box>
                                </Box>

                                {renderSisaBar(po)}

                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1, pt: 1, borderTop: '1px solid #F3F4F6' }}>
                                    <Box sx={{ textAlign: 'center', flex: 1 }}>
                                        <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Order</Typography>
                                        <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>{formatAngka(order)}</Typography>
                                    </Box>
                                    <Box sx={{ textAlign: 'center', flex: 1, borderLeft: '1px solid #F3F4F6', borderRight: '1px solid #F3F4F6' }}>
                                        <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Terkirim</Typography>
                                        <Typography sx={{ fontSize: 12, fontWeight: 700, color: GREEN }}>{formatAngka(terkirim)}</Typography>
                                    </Box>
                                    <Box sx={{ textAlign: 'center', flex: 1 }}>
                                        <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Sisa</Typography>
                                        <Typography sx={{ fontSize: 12, fontWeight: 700, color: sisa > 0 ? ORANGE : GREEN }}>{formatAngka(sisa)}</Typography>
                                    </Box>
                                </Box>

                                <Box sx={{ mt: 1, textAlign: 'center' }}>
                                    <Typography sx={{ fontSize: 10, color: activeTab === 'full' ? GREEN : BLUE, fontWeight: 600 }}>
                                        {activeTab === 'full' ? '📜 Klik untuk lihat history' : activeTab === 'partial' ? '📜 Klik untuk lihat history + input' : '✏️ Klik untuk input pengiriman'}
                                    </Typography>
                                </Box>
                            </CardContent>
                        </Card>
                    );
                })
            )}

            {/* ================= HISTORY DIALOG ================= */}
            <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ bgcolor: BLUE, color: 'white', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <HistoryIcon sx={{ fontSize: 20 }} /> History Kiriman PO
                    </Box>
                    <IconButton size="small" onClick={() => setHistoryOpen(false)} sx={{ color: 'white' }}>
                        <CloseIcon sx={{ fontSize: 20 }} />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers sx={{ p: 0, maxHeight: 600, overflow: 'auto' }}>
                    {selectedPO && (
                        <Box sx={{ p: 2.5 }}>
                            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#F9FAFB', borderRadius: 2, border: '1px solid #E8ECF1' }}>
                                <Typography sx={{ fontSize: 13, fontWeight: 700, color: BLUE, mb: 0.5 }}>{selectedPO.nomorPO || '-'}</Typography>
                                <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#1A1A1A' }}>{selectedPO.namaSekolah || '-'}</Typography>
                                <Typography sx={{ fontSize: 11, color: '#8B95A5' }}>{selectedPO.namaKantin || '-'} • {formatTanggal(selectedPO.tanggal)}</Typography>
                                <Typography sx={{ fontSize: 11, color: '#8B95A5', mt: 0.5 }}>Personil: {selectedPO.namaPersonil || '-'}</Typography>
                            </Box>

                            <Box sx={{ mb: 2, p: 1.5, bgcolor: activeTab === 'full' ? '#F0FDF4' : '#FEF3C7', borderRadius: 2, border: `1px solid ${activeTab === 'full' ? '#BBF7D0' : '#FDE68A'}` }}>
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: activeTab === 'full' ? '#065F46' : '#92400E', mb: 1 }}>
                                    {activeTab === 'full' ? '✅ Terkirim Sepenuhnya' : '⚠️ Terkirim Sebagian'}
                                </Typography>
                                <Grid container spacing={1}>
                                    <Grid size={4}>
                                        <Box sx={{ textAlign: 'center', p: 1, bgcolor: 'white', borderRadius: 1.5 }}>
                                            <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Order</Typography>
                                            <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#374151' }}>{formatAngka(selectedPO.orderTotals.totalQty)}</Typography>
                                        </Box>
                                    </Grid>
                                    <Grid size={4}>
                                        <Box sx={{ textAlign: 'center', p: 1, bgcolor: 'white', borderRadius: 1.5 }}>
                                            <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Terkirim</Typography>
                                            <Typography sx={{ fontSize: 14, fontWeight: 700, color: GREEN }}>{formatAngka(selectedPO.totalTerkirim.totalQty)}</Typography>
                                        </Box>
                                    </Grid>
                                    <Grid size={4}>
                                        <Box sx={{ textAlign: 'center', p: 1, bgcolor: 'white', borderRadius: 1.5 }}>
                                            <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Sisa</Typography>
                                            <Typography sx={{ fontSize: 14, fontWeight: 700, color: ORANGE }}>{formatAngka(selectedPO.totalSisa.totalQty)}</Typography>
                                        </Box>
                                    </Grid>
                                </Grid>
                            </Box>

                            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1A1A1A', mb: 1 }}>
                                📜 History Pengiriman ({selectedPO.kirimRecords.length}x)
                            </Typography>
                            {selectedPO.kirimRecords.length === 0 ? (
                                <Typography sx={{ fontSize: 12, color: '#8B95A5', textAlign: 'center', py: 3 }}>Belum ada history pengiriman.</Typography>
                            ) : (
                                <TableContainer sx={{ border: '1px solid #E8ECF1', borderRadius: 2, mb: 2 }}>
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell sx={{ bgcolor: '#F9FAFB', fontSize: 10, fontWeight: 700 }}>#</TableCell>
                                                <TableCell sx={{ bgcolor: '#F9FAFB', fontSize: 10, fontWeight: 700 }}>Tgl Datang</TableCell>
                                                <TableCell sx={{ bgcolor: '#F9FAFB', fontSize: 10, fontWeight: 700 }}>Tgl Faktur</TableCell>
                                                <TableCell sx={{ bgcolor: '#F9FAFB', fontSize: 10, fontWeight: 700, textAlign: 'right' }}>Qty</TableCell>
                                                <TableCell sx={{ bgcolor: '#F9FAFB', fontSize: 10, fontWeight: 700, textAlign: 'right' }}>Nominal</TableCell>
                                                <TableCell sx={{ bgcolor: '#F9FAFB', fontSize: 10, fontWeight: 700 }}>Personil</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {selectedPO.kirimRecords.map((rec, idx) => (
                                                <TableRow key={rec.id}>
                                                    <TableCell sx={{ fontSize: 11 }}>{idx + 1}</TableCell>
                                                    <TableCell sx={{ fontSize: 11 }}>{formatTanggal(rec.tanggalPODatang)}</TableCell>
                                                    <TableCell sx={{ fontSize: 11 }}>{formatTanggal(rec.tglFakturTerbit)}</TableCell>
                                                    <TableCell sx={{ fontSize: 11, textAlign: 'right', fontWeight: 600 }}>{formatAngka(rec.totalQty)}</TableCell>
                                                    <TableCell sx={{ fontSize: 11, textAlign: 'right', color: GREEN }}>{formatCurrency(rec.nominalInvoice)}</TableCell>
                                                    <TableCell sx={{ fontSize: 11 }}>{rec.personilKirimPO || '-'}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}

                            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1A1A1A', mb: 1 }}>📦 Detail per Produk</Typography>
                            {['UHT', 'Botol', 'Yogurt'].map(group => {
                                const groupKeys = PRODUCT_KEYS.filter(p => p.group === group);
                                return (
                                    <Box key={group} sx={{ mb: 1.5 }}>
                                        <Typography sx={{ fontSize: 11, fontWeight: 700, color: BLUE, mb: 0.75, textTransform: 'uppercase' }}>{group}</Typography>
                                        <Grid container spacing={1}>
                                            {groupKeys.map(p => {
                                                const orderQty = Number(selectedPO[p.key]) || 0;
                                                const kirimQty = selectedPO.totalTerkirim[p.key] || 0;
                                                const diff = orderQty - kirimQty;
                                                return (
                                                    <Grid size={{ xs: 12, sm: 4 }} key={p.key}>
                                                        <Box sx={{ p: 1, bgcolor: '#F9FAFB', borderRadius: 1.5, border: '1px solid #E8ECF1' }}>
                                                            <Typography sx={{ fontSize: 10, fontWeight: 600, color: '#374151', mb: 0.5 }}>{p.label}</Typography>
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                                                                <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Order: {formatAngka(orderQty)}</Typography>
                                                                <Typography sx={{ fontSize: 9, color: GREEN }}>Kirim: {formatAngka(kirimQty)}</Typography>
                                                            </Box>
                                                            <Typography sx={{ fontSize: 10, fontWeight: 700, color: diff === 0 ? GREEN : diff > 0 ? ORANGE : RED, textAlign: 'right' }}>
                                                                {diff === 0 ? '✓ Match' : diff > 0 ? `Kurang ${formatAngka(diff)}` : `Lebih ${formatAngka(Math.abs(diff))}`}
                                                            </Typography>
                                                        </Box>
                                                    </Grid>
                                                );
                                            })}
                                        </Grid>
                                    </Box>
                                );
                            })}
                        </Box>
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 1.5, bgcolor: '#F9FAFB', justifyContent: 'space-between' }}>
                    <Button onClick={() => setHistoryOpen(false)} sx={{ borderRadius: 2, color: '#6B7280' }}>Tutup</Button>
                    {activeTab === 'partial' && (
                        <Button variant="contained" onClick={openFormFromHistory} sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2 }}>
                            Input Pengiriman Tambahan
                        </Button>
                    )}
                </DialogActions>
            </Dialog>

            {/* ================= FORM DIALOG ================= */}
            <Dialog open={formOpen} onClose={() => !saving && setFormOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ bgcolor: BLUE, color: 'white', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <TruckIcon sx={{ fontSize: 20 }} /> Input Pengiriman PO
                    </Box>
                    <IconButton size="small" onClick={() => setFormOpen(false)} sx={{ color: 'white' }}>
                        <CloseIcon sx={{ fontSize: 20 }} />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers sx={{ p: 0, maxHeight: 600, overflow: 'auto' }}>
                    {selectedPO && (
                        <Box sx={{ p: 2.5 }}>
                            {/* Info PO */}
                            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#F9FAFB', borderRadius: 2, border: '1px solid #E8ECF1' }}>
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, mb: 0.5 }}>{selectedPO.nomorPO || '-'}</Typography>
                                <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>{selectedPO.namaSekolah || '-'}</Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>{selectedPO.namaKantin || '-'} • {formatTanggal(selectedPO.tanggal)}</Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>Personil PO: {selectedPO.namaPersonil || '-'}</Typography>
                            </Box>

                            {/* Ringkasan Qty Sisa */}
                            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#FEF3C7', borderRadius: 2, border: '1px solid #FDE68A' }}>
                                <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#92400E', mb: 1 }}>📦 Ringkasan Qty Sisa</Typography>
                                <Grid container spacing={1}>
                                    {['UHT', 'Botol', 'Yogurt'].map((group) => {
                                        const groupKeys = PRODUCT_KEYS.filter(p => p.group === group);
                                        const sisaSum = groupKeys.reduce((sum, p) => sum + (selectedPO.totalSisa[p.key] || 0), 0);
                                        return (
                                            <Grid size={4} key={group}>
                                                <Box sx={{ textAlign: 'center', p: 1, bgcolor: 'white', borderRadius: 1.5 }}>
                                                    <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>{group}</Typography>
                                                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: ORANGE }}>Sisa: {formatAngka(sisaSum)}</Typography>
                                                </Box>
                                            </Grid>
                                        );
                                    })}
                                </Grid>
                            </Box>

                            <form onSubmit={handleFormSubmit}>
                                {/* ✅ SECTION: USER ID (DROPDOWN WAJIB) + AUTO-FILL */}
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1A1A1A', mb: 1 }}>👤 Personil Pengirim *</Typography>
                                <Grid container spacing={1.5} sx={{ mb: 2 }}>
                                    <Grid size={12}>
                                        <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                                            <InputLabel sx={{ fontSize: 11 }}>User ID *</InputLabel>
                                            <Select
                                                value={formData.userid || ''}
                                                onChange={handleUserIdChange}
                                                label="User ID *"
                                                disabled={loadingUser}
                                                sx={{ fontSize: 13, borderRadius: 2 }}
                                                displayEmpty
                                            >
                                                <MenuItem value="" disabled>
                                                    {loadingUser ? 'Memuat daftar user...' : '-- Pilih User ID --'}
                                                </MenuItem>
                                                {daftarUser.map(u => (
                                                    <MenuItem key={u.uid} value={u.uid} sx={{ fontSize: 12 }}>
                                                        {u.userid || u.uid} - {u.nama || u.namaPersonil || '-'}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid size={12}>
                                        <TextField label="Nama Personil" value={formData.namaPersonil || ''} disabled size="small" fullWidth
                                            sx={{ '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2, bgcolor: '#F9FAFB' }, '& .MuiInputBase-input.Mui-disabled': { color: '#1A1A1A !important', WebkitTextFillColor: '#1A1A1A !important', opacity: 1, fontWeight: 500 }, '& .MuiInputLabel-root.Mui-disabled': { color: '#8B95A5 !important', opacity: 1, fontSize: 11 } }}
                                            InputLabelProps={{ shrink: true }}
                                            placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                                    </Grid>
                                    <Grid size={6}>
                                        <TextField label="Role" value={formData.role || ''} disabled size="small" fullWidth
                                            sx={{ '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2, bgcolor: '#F9FAFB' }, '& .MuiInputBase-input.Mui-disabled': { color: '#1A1A1A !important', WebkitTextFillColor: '#1A1A1A !important', opacity: 1, fontWeight: 500 }, '& .MuiInputLabel-root.Mui-disabled': { color: '#8B95A5 !important', opacity: 1, fontSize: 11 } }}
                                            InputLabelProps={{ shrink: true }}
                                            placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                                    </Grid>
                                    <Grid size={6}>
                                        <TextField label="Area" value={formData.area || ''} disabled size="small" fullWidth
                                            sx={{ '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2, bgcolor: '#F9FAFB' }, '& .MuiInputBase-input.Mui-disabled': { color: '#1A1A1A !important', WebkitTextFillColor: '#1A1A1A !important', opacity: 1, fontWeight: 500 }, '& .MuiInputLabel-root.Mui-disabled': { color: '#8B95A5 !important', opacity: 1, fontSize: 11 } }}
                                            InputLabelProps={{ shrink: true }}
                                            placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                                    </Grid>
                                </Grid>

                                {/* Tanggal Pengiriman */}
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1A1A1A', mb: 1 }}>📅 Tanggal Pengiriman</Typography>
                                <Grid container spacing={1.5} sx={{ mb: 2 }}>
                                    <Grid size={{ xs: 12, sm: 6 }}>
                                        <TextField label="Tanggal PO Datang *" name="tanggalPODatang" type="date" value={formData.tanggalPODatang || ''}
                                            onChange={handleFormChange} size="small" fullWidth InputLabelProps={{ shrink: true }} required
                                            sx={{ '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2 } }} />
                                    </Grid>
                                    <Grid size={{ xs: 12, sm: 6 }}>
                                        <TextField label="Tanggal Faktur Terbit *" name="tglFakturTerbit" type="date" value={formData.tglFakturTerbit || ''}
                                            onChange={handleFormChange} size="small" fullWidth InputLabelProps={{ shrink: true }} required
                                            helperText={formData.tglFakturTerbit ? 'Otomatis dari record pertama' : 'Wajib diisi'}
                                            sx={{ '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2 } }} />
                                    </Grid>
                                </Grid>

                                {/* Qty per Produk */}
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1A1A1A', mb: 1 }}>📦 Qty yang Dikirim Kali Ini</Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5', mb: 1.5 }}>Default = qty sisa. Bisa dikurangi jika tidak kirim semua.</Typography>

                                {['UHT', 'Botol', 'Yogurt'].map(group => {
                                    const groupKeys = PRODUCT_KEYS.filter(p => p.group === group);
                                    return (
                                        <Box key={group} sx={{ mb: 1.5 }}>
                                            <Typography sx={{ fontSize: 10, fontWeight: 700, color: BLUE, mb: 0.75, textTransform: 'uppercase' }}>{group}</Typography>
                                            <Grid container spacing={1}>
                                                {groupKeys.map(p => {
                                                    const orderQty = Number(selectedPO[p.key]) || 0;
                                                    const kirimQty = selectedPO.totalTerkirim[p.key] || 0;
                                                    const sisaQty = selectedPO.totalSisa[p.key] || 0;
                                                    return (
                                                        <Grid size={{ xs: 12, sm: 4 }} key={p.key}>
                                                            <Box sx={{ p: 1, bgcolor: '#F9FAFB', borderRadius: 1.5, border: '1px solid #E8ECF1' }}>
                                                                <Typography sx={{ fontSize: 10, fontWeight: 600, color: '#374151', mb: 0.5 }}>{p.label}</Typography>
                                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                                                    <Typography sx={{ fontSize: 9, color: '#8B95A5' }}>Order: {formatAngka(orderQty)}</Typography>
                                                                    <Typography sx={{ fontSize: 9, color: GREEN }}>Kirim: {formatAngka(kirimQty)}</Typography>
                                                                </Box>
                                                                <TextField
                                                                    name={p.key}
                                                                    value={formData[p.key] || '0'}
                                                                    onChange={handleNumber}
                                                                    size="small"
                                                                    fullWidth
                                                                    type="tel"
                                                                    inputProps={{ max: sisaQty, min: 0 }}
                                                                    sx={{
                                                                        '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 1.5, bgcolor: 'white', fontWeight: 700 },
                                                                        '& .MuiOutlinedInput-notchedOutline': { borderColor: ORANGE },
                                                                    }}
                                                                />
                                                                <Typography sx={{ fontSize: 9, color: ORANGE, mt: 0.25, textAlign: 'right' }}>
                                                                    Maks: {formatAngka(sisaQty)}
                                                                </Typography>
                                                            </Box>
                                                        </Grid>
                                                    );
                                                })}
                                            </Grid>
                                        </Box>
                                    );
                                })}

                                {/* Nominal Invoice */}
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1A1A1A', mb: 1, mt: 2 }}>💰 Keuangan <span style={{ color: RED }}>*</span></Typography>
                                <TextField label="Nominal Invoice (Rp) *" name="nominalInvoice" value={formData.nominalInvoice || ''}
                                    onChange={handleNumber} size="small" fullWidth type="tel" placeholder="0" required
                                    sx={{ mb: 2, '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2 } }} />

                                {/* Foto-foto */}
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1A1A1A', mb: 1 }}>📷 Foto Dokumentasi <span style={{ color: RED }}>*</span></Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5', mb: 1.5 }}>Semua foto wajib diupload</Typography>
                                <Grid container spacing={1}>
                                    {['fotoSuratJalan', 'fotoInvoice', 'fotoBuktiPembayaran', 'fotoBarangPODiantar'].map(field => (
                                        <Grid size={{ xs: 12, sm: 6 }} key={field}>
                                            <UploadFoto field={field} label={field.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())} />
                                        </Grid>
                                    ))}
                                </Grid>

                                <Button
                                    type="submit"
                                    variant="contained"
                                    fullWidth
                                    disabled={saving}
                                    startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                                    sx={{ mt: 2, bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 700, fontSize: 13, py: 1.2 }}
                                >
                                    {saving ? 'Menyimpan...' : 'Simpan Pengiriman'}
                                </Button>
                            </form>
                        </Box>
                    )}
                </DialogContent>
            </Dialog>

            {/* Lightbox */}
            <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="lg">
                <IconButton onClick={() => setPreviewImage(null)} sx={{ position: 'absolute', right: 8, top: 8, bgcolor: 'rgba(0,0,0,0.5)', color: 'white', zIndex: 1 }}>
                    <CloseIcon sx={{ fontSize: 20 }} />
                </IconButton>
                <Box component="img" src={previewImage} sx={{ display: 'block', maxWidth: '90vw', maxHeight: '90vh' }} />
            </Dialog>
        </Box>
    );
}
