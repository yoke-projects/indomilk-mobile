// src/components/InputPO.jsx
import React, { useState, useEffect } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Accordion, AccordionSummary, AccordionDetails, Divider, Stack, Chip,
    Avatar, List, ListItem, ListItemText, ListItemSecondaryAction, Autocomplete,
    Dialog, DialogContent, DialogTitle, IconButton
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { fetchDaftarSekolah, fetchKantinBySekolah } from '../utils/surveySearch';
import { uploadToCloudinary } from '../utils/cloudinary';
import { calculateTotalUHT, calculateTotalBotolCair, calculateTotalYogurt, calculateTotalQty } from '../utils/poColumns';

/* ================= HELPER TANGGAL ================= */
const pad = (n) => String(n).padStart(2, '0');
const serialToObj = (s) => {
    const ms = Math.round((s - 25569) * 86400 * 1000);
    const d = new Date(ms);
    return isNaN(d) ? null : d;
};
const toDMY = (v) => {
    if (v == null || v === '') return '';
    if (typeof v === 'string') {
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) return v;
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y,m,d]=v.split('-'); return `${d}/${m}/${y}`; }
        if (/^\d{4}-\d{2}-\d{2}T/.test(v)) { const dt=new Date(v); if(!isNaN(dt)) return `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`; }
        if (/^\d{4,5}(\.\d+)?$/.test(v.trim())) { const dt=serialToObj(Number(v)); if(dt) return `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`; }
    }
    if (typeof v === 'number' && v >= 30000 && v < 60000) { const dt=serialToObj(v); if(dt) return `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`; }
    const dt = new Date(v);
    return isNaN(dt) ? '' : `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`;
};
const toISO = (v) => {
    if (v == null || v === '') return '';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    if (typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v)) { const [d,m,y]=v.split('/'); return `${y}-${m}-${d}`; }
    const dmy = toDMY(v);
    if (dmy) { const [d,m,y]=dmy.split('/'); return `${y}-${m}-${d}`; }
    return '';
};
const getNamaBulan = (date) => ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'][date.getMonth()];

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

/* ================= STATE AWAL ================= */
const getInitialFormData = (user) => {
    const now = new Date();
    return {
        timestamp: now.toISOString(),
        tanggal: toDMY(now), bulan: getNamaBulan(now), tahun: String(now.getFullYear()),
        userid: user?.uid || user?.userid || '', namaPersonil: user?.nama || '',
        role: user?.role || '', area: user?.area || '', region: user?.region || '',
        namaSekolah: '', namaKantin: '', nomorPO: '', tanggalPembuatanPO: toDMY(now),
        kidsUhtCokelat: '', kidsUhtCokelatLessSugar: '', kidsUhtStroberi: '', kidsUhtVanila: '', kidsUhtFullCream: '',
        kidsBotolStroberi: '', kidsBotolCokelat: '', kidsBotolMelon: '',
        kidsYogurtOriginal: '', kidsYogurtBlueberry: '', kidsYogurtStrawberry: '',
        linkFotoSuratPO: '', estimasiPengiriman: '', tanggalPODatang: '', tglFakturTerbit: '',
        linkFotoSuratJalan: '', linkFotoInvoice: '', nominalInvoice: '',
        linkFotoBuktiPembayaran: '', linkFotoBarangPODiantar: '',
    };
};

/* ================= WARNA & STYLE ================= */
const BLUE = '#0054A6', BLUE_DARK = '#003d7a', BLUE_SOFT = '#e3f2fd';
const GREEN = '#4CAF50', GREEN_DARK = '#388E3C', ORANGE = '#FF9800', BG = '#F0F4F8';

const tfNormal = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5 },
    '& .MuiInputLabel-root': { fontSize: 11 },
    '& .MuiFormHelperText-root': { fontSize: 10, mt: 0.3 },
};
const tfDisabled = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5, bgcolor: BLUE_SOFT, '& fieldset': { borderColor: '#bbdefb' } },
    '& .MuiInputBase-input.Mui-disabled': { color: '#000000 !important', WebkitTextFillColor: '#000000 !important', opacity: 1, fontWeight: 600 },
    '& .MuiInputLabel-root.Mui-disabled': { color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600, fontSize: 11 },
    '& .MuiFormHelperText-root': { fontSize: 10, color: '#555' },
};
// Style khusus untuk input type="date" agar label tidak tertutup
const tfDate = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5 },
    '& .MuiInputLabel-root': {
        fontSize: 10,
        transform: 'translate(12px, -20px) scale(0.75)',
        transformOrigin: 'top left',
        bgcolor: '#fff',
        px: 0.5,
    },
    '& .MuiInputLabel-root.Mui-focused': { color: BLUE },
    '& .MuiFormHelperText-root': { fontSize: 10, mt: 0.3 },
};
const tfDateDisabled = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5, bgcolor: BLUE_SOFT, '& fieldset': { borderColor: '#bbdefb' } },
    '& .MuiInputBase-input.Mui-disabled': { color: '#000000 !important', WebkitTextFillColor: '#000000 !important', opacity: 1, fontWeight: 600 },
    '& .MuiInputLabel-root': {
        color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600, fontSize: 10,
        transform: 'translate(12px, -20px) scale(0.75)',
        transformOrigin: 'top left',
        bgcolor: BLUE_SOFT,
        px: 0.5,
    },
    '& .MuiFormHelperText-root': { fontSize: 10, color: '#555' },
};
const accStyle = { mb: 1, borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', '&:before': { display: 'none' } };
const accSummaryStyle = { minHeight: 44, '& .MuiAccordionSummary-content': { my: 0.5 } };
const accTitleStyle = { fontSize: 13, fontWeight: 700, color: BLUE };

/* ================= KOMPONEN UTAMA ================= */
export default function InputPO() {
    const { user } = useAuth();
    const [view, setView] = useState('list');
    const [editingId, setEditingId] = useState(null);
    const [poList, setPoList] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [formData, setFormData] = useState(getInitialFormData(user));
    const [daftarSekolah, setDaftarSekolah] = useState([]);
    const [daftarKantin, setDaftarKantin] = useState([]);
    const [loadingSekolah, setLoadingSekolah] = useState(false);
    const [loadingKantin, setLoadingKantin] = useState(false);
    const [uploading, setUploading] = useState({});
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [expandedSections, setExpandedSections] = useState({ s1: true, s2: true, s3: true, s4: true, s5: true, s6: false, s7: false });
    const [previewImage, setPreviewImage] = useState(null); // untuk lightbox

    const isEditMode = editingId !== null;
    const toggleSection = (id) => setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));

    /* ---------- FETCH RIWAYAT ---------- */
    const fetchUserPOs = async () => {
        setLoadingList(true);
        try {
            const uid = user?.uid || user?.userid;
            if (!uid) return;
            const snap = await get(query(ref(db, 'po_data'), orderByChild('userid'), equalTo(uid)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setPoList(list);
        } catch (e) { console.error(e); }
        finally { setLoadingList(false); }
    };
    useEffect(() => { if (view === 'list') fetchUserPOs(); }, [view, user]);

    /* ---------- AUTO NOMOR PO ---------- */
    useEffect(() => {
        if (isEditMode || !formData.namaSekolah || !formData.namaKantin) return;
        (async () => {
            const uid = user?.uid || user?.userid || 'USER';
            const snap = await get(query(ref(db, 'po_data'), orderByChild('userid'), equalTo(uid)));
            const cnt = snap.exists() ? Object.keys(snap.val()).length : 0;
            const urut = String(cnt + 1).padStart(2, '0');
            setFormData(p => ({ ...p, nomorPO: `${urut}/PO/${uid}/${formData.namaSekolah}/${formData.namaKantin}/${formData.bulan}/${formData.tahun}` }));
        })();
    }, [isEditMode, formData.namaSekolah, formData.namaKantin, formData.bulan, formData.tahun, user]);

    /* ---------- SEKOLAH & KANTIN ---------- */
    useEffect(() => {
        if (view === 'form' && !isEditMode) {
            setLoadingSekolah(true);
            fetchDaftarSekolah().then(setDaftarSekolah).finally(() => setLoadingSekolah(false));
        }
    }, [view, isEditMode]);
    useEffect(() => {
        if (isEditMode) return;
        if (!formData.namaSekolah || view !== 'form') { setDaftarKantin([]); return; }
        setLoadingKantin(true);
        fetchKantinBySekolah(formData.namaSekolah).then(setDaftarKantin).finally(() => setLoadingKantin(false));
    }, [formData.namaSekolah, view, isEditMode]);

    /* ---------- HANDLERS ---------- */
    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
    const handleNumber = (e) => setFormData({ ...formData, [e.target.name]: e.target.value.replace(/\D/g, '') });

    const handleFile = async (e, key) => {
        const f = e.target.files[0]; if (!f) return;
        if (!f.type.startsWith('image/')) return setMessage({ type: 'error', text: 'File harus gambar.' });
        if (f.size > 10 * 1024 * 1024) return setMessage({ type: 'error', text: 'Maksimal 10MB.' });
        setUploading(p => ({ ...p, [key]: 0 }));
        try {
            const compressed = await compressImage(f, 800, 0.6);
            const url = await uploadToCloudinary(compressed, pr => setUploading(p => ({ ...p, [key]: pr })));
            setFormData(p => ({ ...p, [key]: url }));
            setMessage({ type: 'success', text: 'Foto berhasil diupload!' });
        } catch (err) { setMessage({ type: 'error', text: 'Upload gagal: ' + err.message }); }
        finally { setUploading(p => { const s = { ...p }; delete s[key]; return s; }); }
    };
    const delImage = (key) => setFormData(p => ({ ...p, [key]: '' }));

    /* ---------- EDIT ---------- */
    const onEdit = (po) => {
        setEditingId(po.id);
        setFormData({
            ...po,
            timestamp: po.timestamp || new Date().toISOString(),
            tanggal: toDMY(po.tanggal) || toDMY(new Date()),
            bulan: po.bulan || getNamaBulan(new Date()),
            tahun: po.tahun || String(new Date().getFullYear()),
            userid: po.userid || user?.uid || user?.userid || '',
            namaPersonil: po.namaPersonil || user?.nama || '',
            role: po.role || user?.role || '',
            area: po.area || user?.area || '',
            region: po.region || user?.region || '',
            namaSekolah: po.namaSekolah || '',
            namaKantin: po.namaKantin || '',
            nomorPO: po.nomorPO || '',
            tanggalPembuatanPO: toDMY(po.tanggalPembuatanPO) || toDMY(new Date()),
            kidsUhtCokelat: po.kidsUhtCokelat || '', kidsUhtCokelatLessSugar: po.kidsUhtCokelatLessSugar || '',
            kidsUhtStroberi: po.kidsUhtStroberi || '', kidsUhtVanila: po.kidsUhtVanila || '', kidsUhtFullCream: po.kidsUhtFullCream || '',
            kidsBotolStroberi: po.kidsBotolStroberi || '', kidsBotolCokelat: po.kidsBotolCokelat || '', kidsBotolMelon: po.kidsBotolMelon || '',
            kidsYogurtOriginal: po.kidsYogurtOriginal || '', kidsYogurtBlueberry: po.kidsYogurtBlueberry || '', kidsYogurtStrawberry: po.kidsYogurtStrawberry || '',
            linkFotoSuratPO: po.linkFotoSuratPO || '',
            estimasiPengiriman: toISO(po.estimasiPengiriman) || '', tanggalPODatang: toISO(po.tanggalPODatang) || '', tglFakturTerbit: toISO(po.tglFakturTerbit) || '',
            linkFotoSuratJalan: po.linkFotoSuratJalan || '', linkFotoInvoice: po.linkFotoInvoice || '',
            nominalInvoice: po.nominalInvoice || '', linkFotoBuktiPembayaran: po.linkFotoBuktiPembayaran || '', linkFotoBarangPODiantar: po.linkFotoBarangPODiantar || '',
        });
        setExpandedSections({ s1: true, s2: true, s3: true, s4: true, s5: true, s6: false, s7: false });
        setView('form'); setMessage({ type: '', text: '' });
    };

    const onNew = () => { setEditingId(null); setFormData(getInitialFormData(user)); setExpandedSections({ s1: true, s2: true, s3: true, s4: true, s5: true, s6: false, s7: false }); setView('form'); setMessage({ type: '', text: '' }); };

    const onSubmit = async (e) => {
        e.preventDefault(); setLoadingSubmit(true); setMessage({ type: '', text: '' });
        if (!formData.namaSekolah || !formData.namaKantin || !formData.nomorPO) {
            setMessage({ type: 'error', text: 'Sekolah, Kantin, Nomor PO wajib diisi.' }); setLoadingSubmit(false); return;
        }
        try {
            const dataToSave = {
                ...formData,
                tanggal: toDMY(formData.tanggal), tanggalPembuatanPO: toDMY(formData.tanggalPembuatanPO),
                estimasiPengiriman: toDMY(formData.estimasiPengiriman), tanggalPODatang: toDMY(formData.tanggalPODatang), tglFakturTerbit: toDMY(formData.tglFakturTerbit),
                totalUHT: calculateTotalUHT(formData), totalBotolCair: calculateTotalBotolCair(formData),
                totalYogurt: calculateTotalYogurt(formData), totalQty: calculateTotalQty(formData),
            };
            if (isEditMode) await set(ref(db, `po_data/${editingId}`), dataToSave);
            else await set(push(ref(db, 'po_data')), dataToSave);
            setMessage({ type: 'success', text: isEditMode ? 'PO berhasil diupdate!' : 'PO baru berhasil disimpan!' });
            setTimeout(() => { setView('list'); setEditingId(null); setFormData(getInitialFormData(user)); }, 1200);
        } catch (err) { setMessage({ type: 'error', text: 'Gagal: ' + err.message }); }
        finally { setLoadingSubmit(false); }
    };

   /* ---------- UPLOAD WIDGET (KAMERA + GALERI) ---------- */
const Upload = ({ field, label }) => (
    <Box sx={{ mb: 1.5 }}>
        <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75, textAlign: 'center' }}>
            {label}
        </Typography>

        {/* Dua tombol: Kamera & Galeri */}
        <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
            {/* Tombol Kamera */}
            <label style={{
                flex: 1,
                border: '2px dashed #D1D5DB',
                background: '#F9FAFB',
                color: '#0054A6',
                borderRadius: 12,
                padding: '10px 8px',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                transition: 'all 0.2s',
            }}>
                📷 Kamera
                <input
                    type="file"
                    hidden
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleFile(e, field)}
                />
            </label>

            {/* Tombol Galeri */}
            <label style={{
                flex: 1,
                border: '2px dashed #D1D5DB',
                background: '#F9FAFB',
                color: '#0054A6',
                borderRadius: 12,
                padding: '10px 8px',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                transition: 'all 0.2s',
            }}>
                🖼️ Galeri
                <input
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={(e) => handleFile(e, field)}
                />
            </label>
        </Box>

        {uploading[field] !== undefined && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                <CircularProgress size={14} sx={{ color: '#0054A6' }} />
                <Typography sx={{ fontSize: 10, color: '#0054A6' }}>Upload {uploading[field]}%</Typography>
            </Box>
        )}

        {/* Preview Foto */}
        {formData[field] && (
            <Box sx={{
                position: 'relative',
                borderRadius: 2,
                overflow: 'hidden',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                maxWidth: 200,
                mx: 'auto',
                border: '1px solid #E8ECF1',
                cursor: 'pointer',
            }}
                onClick={() => setPreviewImage(formData[field])}>
                <img src={formData[field]} alt={label} style={{ width: '100%', maxHeight: 120, objectFit: 'cover', display: 'block' }} />
                <Box sx={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 0.5 }}>
                    <Box sx={{
                        background: 'rgba(0,84,166,0.9)',
                        color: '#fff',
                        borderRadius: 1,
                        padding: '4px 6px',
                        fontSize: 10,
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.3,
                    }}>
                        <ZoomInIcon sx={{ fontSize: 12 }} /> Lihat
                    </Box>
                    <button type="button" onClick={(e) => { e.stopPropagation(); delImage(field); }}
                        style={{
                            background: 'rgba(239,68,68,0.9)',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 1,
                            padding: '4px 6px',
                            fontSize: 10,
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}>
                        Hapus
                    </button>
                </Box>
            </Box>
        )}
    </Box>
);

    /* ================= TAMPILAN LIST ================= */
    if (view === 'list') {
        return (
            <Box sx={{ maxWidth: 540, mx: 'auto', p: '14px 12px 40px', bgcolor: BG, minHeight: '100vh' }}>
                <Box sx={{ background: 'linear-gradient(135deg,' + BLUE + ',#0072d0)', color: '#fff', borderRadius: 3, p: '14px 16px', display: 'flex', alignItems: 'center', gap: 1.5, mb: 2, boxShadow: '0 6px 18px rgba(0,84,166,0.12)' }}>
                    <Typography sx={{ fontSize: 26 }}>PO</Typography>
                    <Box>
                        <Typography sx={{ m: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>Riwayat PO Saya</Typography>
                        <Typography sx={{ m: 0, mt: 0.3, fontSize: 11, opacity: 0.9 }}>{user?.nama} | {user?.role}</Typography>
                    </Box>
                </Box>

                {message.text && <Alert severity={message.type} sx={{ mb: 1.5, borderRadius: 1.5, fontSize: 12 }}>{message.text}</Alert>}

                <button onClick={onNew} style={{ width: '100%', marginBottom: 14, border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg,' + GREEN + ',' + GREEN_DARK + ')', color: '#fff', fontWeight: 600, fontSize: 13, padding: '11px 14px', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 3px 10px rgba(76,175,80,0.3)' }}>+ Buat PO Baru</button>

                {loadingList ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={22} /></Box>
                    : poList.length === 0 ? <Box sx={{ textAlign: 'center', p: 3, color: '#7a8a9a', fontSize: 12 }}>Belum ada riwayat PO.</Box>
                        : (
                            <List sx={{ bgcolor: 'transparent' }}>
                                {poList.map((po) => (
                                    <Box key={po.id} sx={{ mb: 1, bgcolor: '#fff', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', border: '1px solid #e6ebf1', transition: 'all 0.2s ease', '&:hover': { boxShadow: '0 4px 12px rgba(0,84,166,0.1)', transform: 'translateY(-1px)' } }}>
                                        <ListItem sx={{ py: 1.25, px: 1.5 }}>
                                            <Avatar sx={{ bgcolor: BLUE, mr: 1.5, width: 38, height: 38, fontSize: 13, fontWeight: 700 }}>{po.totalQty || 0}</Avatar>
                                            <ListItemText
                                                primary={<Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{po.nomorPO}</Typography>}
                                                secondary={
                                                    <Box sx={{ mt: 0.3 }}>
                                                        <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#1f2d3d' }}>{po.namaSekolah}</Typography>
                                                        <Typography sx={{ fontSize: 10, color: '#7a8a9a', mt: 0.3 }}>{po.namaKantin} | {toDMY(po.tanggal)}</Typography>
                                                    </Box>
                                                }
                                            />
                                            <ListItemSecondaryAction>
                                                <button onClick={() => onEdit(po)} style={{ width: 30, height: 30, border: 'none', borderRadius: 7, cursor: 'pointer', background: '#fff3e0', color: ORANGE, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>Edit</button>
                                            </ListItemSecondaryAction>
                                        </ListItem>
                                    </Box>
                                ))}
                            </List>
                        )}

                {/* LIGHTBOX PREVIEW */}
                <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth
                    PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 2 } }}>
                    <DialogTitle sx={{ color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Preview Foto</Typography>
                        <IconButton onClick={() => setPreviewImage(null)} sx={{ color: '#fff' }}>
                            <CloseIcon />
                        </IconButton>
                    </DialogTitle>
                    <DialogContent sx={{ p: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
                        {previewImage && (
                            <img src={previewImage} alt="Preview" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 8 }} />
                        )}
                    </DialogContent>
                </Dialog>
            </Box>
        );
    }

    /* ================= TAMPILAN FORM ================= */
    const tUHT = calculateTotalUHT(formData), tBotol = calculateTotalBotolCair(formData),
        tYog = calculateTotalYogurt(formData), tQty = calculateTotalQty(formData);

    return (
        <Box sx={{ maxWidth: 540, mx: 'auto', p: '14px 12px 40px', bgcolor: BG, minHeight: '100vh' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
                <button onClick={() => setView('list')} style={{ width: 32, height: 32, border: 'none', borderRadius: 8, cursor: 'pointer', background: '#fff', color: BLUE, fontSize: 18, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>←</button>
                <Box sx={{ ml: 1, flexGrow: 1 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, color: BLUE, lineHeight: 1.2 }}>{isEditMode ? 'Edit PO (Read Only)' : 'Buat PO Baru'}</Typography>
                    {isEditMode && <Typography sx={{ fontSize: 10.5, color: '#7a8a9a', mt: 0.2 }}>Hanya bisa ubah foto</Typography>}
                </Box>
            </Box>

            {message.text && <Alert severity={message.type} sx={{ mb: 1.5, borderRadius: 1.5, fontSize: 12 }}>{message.text}</Alert>}

            <form onSubmit={onSubmit}>
                <Accordion expanded={expandedSections.s1} onChange={() => toggleSection('s1')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>1. Info Transaksi (Otomatis)</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        <TextField label="Tanggal" value={formData.tanggal} disabled size="small" fullWidth sx={tfDisabled} />
                        <Stack direction="row" spacing={1}>
                            <TextField label="Bulan" value={formData.bulan} disabled size="small" fullWidth sx={tfDisabled} />
                            <TextField label="Tahun" value={formData.tahun} disabled size="small" fullWidth sx={tfDisabled} />
                        </Stack>
                        <Divider sx={{ my: 1 }} />
                        <TextField label="Nama Personil" value={formData.namaPersonil} disabled size="small" fullWidth sx={tfDisabled} />
                        <Stack direction="row" spacing={1}>
                            <TextField label="Role" value={formData.role} disabled size="small" fullWidth sx={tfDisabled} />
                            <TextField label="Area" value={formData.area} disabled size="small" fullWidth sx={tfDisabled} />
                        </Stack>
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s2} onChange={() => toggleSection('s2')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>2. Pilih Sekolah & Kantin *</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        {isEditMode ? (
                            <>
                                <TextField label="Nama Sekolah" value={formData.namaSekolah} disabled size="small" fullWidth sx={tfDisabled} />
                                <TextField label="Nama Kantin" value={formData.namaKantin} disabled size="small" fullWidth sx={tfDisabled} />
                            </>
                        ) : (
                            <>
                                <AutocompleteField label="Nama Sekolah" value={formData.namaSekolah} options={daftarSekolah} loading={loadingSekolah} onChange={(v) => setFormData(p => ({ ...p, namaSekolah: v || '', namaKantin: '' }))} />
                                <AutocompleteField label="Nama Kantin" value={formData.namaKantin} options={daftarKantin} loading={loadingKantin} disabled={!formData.namaSekolah} placeholder={formData.namaSekolah ? 'Cari kantin...' : 'Pilih sekolah dulu'} onChange={(v) => setFormData(p => ({ ...p, namaKantin: v || '' }))} />
                            </>
                        )}
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s3} onChange={() => toggleSection('s3')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>3. Info Purchase Order *</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        <TextField label="Nomor PO (Otomatis)" value={formData.nomorPO} disabled size="small" fullWidth sx={tfDisabled} helperText="Urut/PO/Userid/Sekolah/Kantin/Bulan/Tahun" />
                        <TextField label="Tgl Pembuatan PO" value={formData.tanggalPembuatanPO} disabled size="small" fullWidth sx={tfDisabled} helperText={isEditMode ? 'Tidak dapat diubah' : 'Otomatis = hari ini'} />
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s4} onChange={() => toggleSection('s4')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>4. Produk Indomilk</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.75 }}><Typography sx={{ fontSize: 11, fontWeight: 700, color: BLUE, textTransform: 'uppercase', letterSpacing: 0.3 }}>UHT</Typography></Box>
                        <TextField label="Cokelat" name="kidsUhtCokelat" value={formData.kidsUhtCokelat} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Cokelat Less Sugar" name="kidsUhtCokelatLessSugar" value={formData.kidsUhtCokelatLessSugar} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Stroberi" name="kidsUhtStroberi" value={formData.kidsUhtStroberi} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Vanila" name="kidsUhtVanila" value={formData.kidsUhtVanila} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Full Cream" name="kidsUhtFullCream" value={formData.kidsUhtFullCream} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <Chip label={`Total UHT: ${tUHT}`} size="small" variant="outlined" sx={{ mt: 0.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />

                        <Divider sx={{ my: 1.5 }} />
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.75 }}><Typography sx={{ fontSize: 11, fontWeight: 700, color: BLUE, textTransform: 'uppercase', letterSpacing: 0.3 }}>Botol Cair</Typography></Box>
                        <TextField label="Stroberi" name="kidsBotolStroberi" value={formData.kidsBotolStroberi} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Cokelat" name="kidsBotolCokelat" value={formData.kidsBotolCokelat} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Melon" name="kidsBotolMelon" value={formData.kidsBotolMelon} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <Chip label={`Total Botol: ${tBotol}`} size="small" variant="outlined" sx={{ mt: 0.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />

                        <Divider sx={{ my: 1.5 }} />
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.75 }}><Typography sx={{ fontSize: 11, fontWeight: 700, color: BLUE, textTransform: 'uppercase', letterSpacing: 0.3 }}>Yogurt</Typography></Box>
                        <TextField label="Original" name="kidsYogurtOriginal" value={formData.kidsYogurtOriginal} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Blueberry" name="kidsYogurtBlueberry" value={formData.kidsYogurtBlueberry} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <TextField label="Strawberry" name="kidsYogurtStrawberry" value={formData.kidsYogurtStrawberry} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                        <Chip label={`Total Yogurt: ${tYog}`} size="small" variant="outlined" sx={{ mt: 0.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />

                        <Box sx={{ mt: 1.5, p: 1.5, bgcolor: BLUE_SOFT, borderRadius: 2, textAlign: 'center' }}>
                            <Typography sx={{ fontSize: 10, color: '#7a8a9a', letterSpacing: 0.5, fontWeight: 600 }}>TOTAL QTY</Typography>
                            <Typography sx={{ fontSize: 22, fontWeight: 800, color: BLUE, lineHeight: 1.1, mt: 0.5 }}>{tQty}</Typography>
                        </Box>
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s5} onChange={() => toggleSection('s5')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>5. Foto Surat PO & Estimasi</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        <Upload field="linkFotoSuratPO" label="Foto Surat PO" />
                        <TextField label="Estimasi Pengiriman" name="estimasiPengiriman" type="date" value={formData.estimasiPengiriman} onChange={handleChange} size="small" fullWidth
                            InputLabelProps={{ shrink: true, sx: { fontSize: 10 } }} disabled={isEditMode} sx={isEditMode ? tfDateDisabled : tfDate} />
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s6} onChange={() => toggleSection('s6')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>6. Status PO & Invoice</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        {/* Label diperpendek agar tidak tertutup */}
                        <TextField label="Tgl PO Datang" name="tanggalPODatang" type="date" value={formData.tanggalPODatang} onChange={handleChange} size="small" fullWidth
                            InputLabelProps={{ shrink: true, sx: { fontSize: 10 } }} disabled={isEditMode} sx={isEditMode ? tfDateDisabled : tfDate} />
                        <TextField label="Tgl Faktur Terbit" name="tglFakturTerbit" type="date" value={formData.tglFakturTerbit} onChange={handleChange} size="small" fullWidth
                            InputLabelProps={{ shrink: true, sx: { fontSize: 10 } }} disabled={isEditMode} sx={isEditMode ? tfDateDisabled : tfDate} />
                        <Upload field="linkFotoSuratJalan" label="Foto Surat Jalan" />
                        <Upload field="linkFotoInvoice" label="Foto Invoice" />
                        <TextField label="Nominal Invoice (Rp)" name="nominalInvoice" value={formData.nominalInvoice} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s7} onChange={() => toggleSection('s7')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>7. Bukti Pembayaran & Barang</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        <Upload field="linkFotoBuktiPembayaran" label="Foto Bukti Pembayaran" />
                        <Upload field="linkFotoBarangPODiantar" label="Foto Barang PO Diantar" />
                    </AccordionDetails>
                </Accordion>

                <button type="submit" disabled={loadingSubmit} style={{ width: '100%', marginTop: 14, border: 'none', cursor: loadingSubmit ? 'wait' : 'pointer', color: '#fff', background: 'linear-gradient(135deg,' + BLUE + ',' + BLUE_DARK + ')', fontWeight: 700, fontSize: 13.5, padding: 13, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 4px 14px rgba(0,84,166,0.3)', opacity: loadingSubmit ? 0.7 : 1 }}>
                    {loadingSubmit ? <CircularProgress size={18} color="inherit" /> : null}
                    {loadingSubmit ? 'Menyimpan...' : (isEditMode ? 'Update PO (Foto Saja)' : 'Simpan PO Baru')}
                </button>
            </form>

            {/* LIGHTBOX PREVIEW (di form juga) */}
            <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth
                PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 2 } }}>
                <DialogTitle sx={{ color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Preview Foto</Typography>
                    <IconButton onClick={() => setPreviewImage(null)} sx={{ color: '#fff' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
                    {previewImage && (
                        <img src={previewImage} alt="Preview" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 8 }} />
                    )}
                </DialogContent>
            </Dialog>
        </Box>
    );
}

/* ---------- AUTOCOMPLETE FIELD ---------- */
function AutocompleteField({ label, value, options, onChange, loading, disabled, placeholder }) {
    const current = value || '';
    const mergedOptions = current && !options.includes(current) ? [current, ...options] : options;
    return (
        <Autocomplete
            options={mergedOptions} loading={loading} disabled={disabled} value={current}
            onChange={(e, v) => onChange(v)}
            autoSelect={false}
            sx={{ mb: 1 }}
            renderInput={(params) => (
                <TextField {...params} label={label} placeholder={placeholder} required size="small"
                    sx={{
                        '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5 },
                        '& .MuiInputLabel-root': { fontSize: 11 },
                        ...(disabled ? {
                            '& .MuiInputBase-input.Mui-disabled': { color: '#000 !important', WebkitTextFillColor: '#000 !important', opacity: 1, fontWeight: 600 },
                            '& .MuiInputLabel-root.Mui-disabled': { color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600 },
                            '& .MuiOutlinedInput-notchedOutline': { borderColor: '#bbdefb', bgcolor: BLUE_SOFT },
                        } : {}),
                    }}
                    InputProps={{
                        ...params.InputProps,
                        endAdornment: (<>{loading ? <CircularProgress size={14} /> : null}{params.InputProps?.endAdornment}</>)
                    }} />
            )}
        />
    );
}