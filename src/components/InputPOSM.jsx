// src/components/InputPOSM.jsx
import React, { useState, useEffect } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Accordion, AccordionSummary, AccordionDetails, Divider, Stack, Chip,
    Avatar, List, ListItem, ListItemText, ListItemSecondaryAction, Autocomplete,
    Dialog, DialogContent, DialogTitle, IconButton, FormControl, Select, MenuItem,
    FormControlLabel, Radio, RadioGroup, FormLabel
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { fetchDaftarSekolah, fetchKantinBySekolah } from '../utils/surveySearch';
import { uploadToCloudinary } from '../utils/cloudinary_posm';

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

/* ================= WARNA & STYLE ================= */
const BLUE = '#0054A6', BLUE_DARK = '#003d7a', BLUE_SOFT = '#e3f2fd';
const GREEN = '#4CAF50', GREEN_DARK = '#388E3C', ORANGE = '#FF9800', RED = '#d32f2f', BG = '#F0F4F8';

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
const tfDate = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5 },
    '& .MuiInputLabel-root': { fontSize: 10, transform: 'translate(12px, -20px) scale(0.75)', transformOrigin: 'top left', bgcolor: '#fff', px: 0.5 },
};
const tfDateDisabled = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5, bgcolor: BLUE_SOFT, '& fieldset': { borderColor: '#bbdefb' } },
    '& .MuiInputBase-input.Mui-disabled': { color: '#000000 !important', WebkitTextFillColor: '#000000 !important', opacity: 1, fontWeight: 600 },
    '& .MuiInputLabel-root': { color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600, fontSize: 10, transform: 'translate(12px, -20px) scale(0.75)', transformOrigin: 'top left', bgcolor: BLUE_SOFT, px: 0.5 },
};
const accStyle = { mb: 1, borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', '&:before': { display: 'none' } };
const accSummaryStyle = { minHeight: 44, '& .MuiAccordionSummary-content': { my: 0.5, justifyContent: 'center' } };
const accTitleStyle = { fontSize: 13, fontWeight: 700, color: BLUE };

/* ================= STATE AWAL ================= */
const getInitialFormData = (user) => {
    const now = new Date();
    return {
        timestamp: now.toISOString(),
        tanggal: toDMY(now), bulan: getNamaBulan(now), tahun: String(now.getFullYear()),
        userid: user?.uid || user?.userid || '', namaPersonil: user?.nama || '',
        role: user?.role || '', area: user?.area || '', region: user?.region || '',
        namaSekolah: '', kantinName: '',
        fotoAbsen: '',
        stikerChiller: '', alasanStikerChiller: '', fotoStikerChiller: '',
        bannerKantin: '', alasanBannerKantin: '', fotoBannerKantin: '',
        taplakMeja: '', jumlahTaplak: '', alasanTaplakMeja: '', fotoTaplakMeja: '',
        floorMat: '', jumlahFloorMat: '', alasanFloorMat: '', fotoFloorMat: '',
    };
};

/* ================= KOMPONEN UTAMA ================= */
export default function InputPOSM() {
    const { user } = useAuth();
    const [view, setView] = useState('list');
    const [editingId, setEditingId] = useState(null);
    const [posmList, setPosmList] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [formData, setFormData] = useState(getInitialFormData(user));
    const [daftarSekolah, setDaftarSekolah] = useState([]);
    const [daftarKantin, setDaftarKantin] = useState([]);
    const [loadingSekolah, setLoadingSekolah] = useState(false);
    const [loadingKantin, setLoadingKantin] = useState(false);
    const [uploading, setUploading] = useState({});
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [expandedSections, setExpandedSections] = useState({ s1: true, s2: true, s3: true, s4: false, s5: false, s6: false, s7: false });
    const [previewImage, setPreviewImage] = useState(null);

    const isEditMode = editingId !== null;
    const toggleSection = (id) => setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));

    /* ---------- FETCH RIWAYAT ---------- */
    const fetchUserPOSM = async () => {
        setLoadingList(true);
        try {
            const uid = user?.uid || user?.userid;
            if (!uid) return;
            const snap = await get(query(ref(db, 'posm_data'), orderByChild('userid'), equalTo(uid)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setPosmList(list);
        } catch (e) { console.error(e); }
        finally { setLoadingList(false); }
    };
    useEffect(() => { if (view === 'list') fetchUserPOSM(); }, [view, user]);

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
    const onEdit = (posm) => {
        setEditingId(posm.id);
        setFormData({
            ...posm,
            tanggal: toDMY(posm.tanggal) || toDMY(new Date()),
        });
        setExpandedSections({ s1: true, s2: true, s3: true, s4: true, s5: true, s6: true, s7: true });
        setView('form'); setMessage({ type: '', text: '' });
    };

    const onNew = () => { setEditingId(null); setFormData(getInitialFormData(user)); setExpandedSections({ s1: true, s2: true, s3: true, s4: false, s5: false, s6: false, s7: false }); setView('form'); setMessage({ type: '', text: '' }); };

    const onSubmit = async (e) => {
        e.preventDefault(); setLoadingSubmit(true); setMessage({ type: '', text: '' });
        if (!formData.namaSekolah || !formData.kantinName) {
            setMessage({ type: 'error', text: 'Sekolah dan Kantin wajib diisi.' }); setLoadingSubmit(false); return;
        }
        try {
            const dataToSave = { ...formData, tanggal: toDMY(formData.tanggal) };
            if (isEditMode) await set(ref(db, `posm_data/${editingId}`), dataToSave);
            else await set(push(ref(db, 'posm_data')), dataToSave);
            setMessage({ type: 'success', text: isEditMode ? 'POSM berhasil diupdate!' : 'POSM baru berhasil disimpan!' });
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

    /* ---------- STATUS CHIP (CENTERED) ---------- */
    const StatusChip = ({ value }) => {
        if (!value) return <Chip label="-" size="small" sx={{ fontSize: 10 }} />;
        const v = value.toLowerCase().trim();
        if (v === 'terpasang' || v === 'ya') return <Chip icon={<CheckCircleIcon sx={{ fontSize: 14 }} />} label={value} size="small" sx={{ fontSize: 10, bgcolor: '#e8f5e9', color: '#2e7d32', fontWeight: 600 }} />;
        if (v === 'tidak terpasang' || v === 'tidak') return <Chip icon={<CancelIcon sx={{ fontSize: 14 }} />} label={value} size="small" sx={{ fontSize: 10, bgcolor: '#ffebee', color: '#c62828', fontWeight: 600 }} />;
        return <Chip label={value} size="small" sx={{ fontSize: 10 }} />;
    };

    /* ================= TAMPILAN LIST ================= */
    if (view === 'list') {
        return (
            <Box sx={{ maxWidth: 540, mx: 'auto', p: '14px 12px 40px', bgcolor: BG, minHeight: '100vh' }}>
                <Box sx={{ background: 'linear-gradient(135deg,' + BLUE + ',#0072d0)', color: '#fff', borderRadius: 3, p: '14px 16px', display: 'flex', alignItems: 'center', gap: 1.5, mb: 2, boxShadow: '0 6px 18px rgba(0,84,166,0.12)' }}>
                    <Typography sx={{ fontSize: 26 }}>POSM</Typography>
                    <Box>
                        <Typography sx={{ m: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>Riwayat POSM Saya</Typography>
                        <Typography sx={{ m: 0, mt: 0.3, fontSize: 11, opacity: 0.9 }}>{user?.nama} | {user?.role}</Typography>
                    </Box>
                </Box>

                {message.text && <Alert severity={message.type} sx={{ mb: 1.5, borderRadius: 1.5, fontSize: 12 }}>{message.text}</Alert>}

                <button onClick={onNew} style={{ width: '100%', marginBottom: 14, border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg,' + GREEN + ',' + GREEN_DARK + ')', color: '#fff', fontWeight: 600, fontSize: 13, padding: '11px 14px', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 3px 10px rgba(76,175,80,0.3)' }}>+ Input POSM Baru</button>

                {loadingList ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={22} /></Box>
                    : posmList.length === 0 ? <Box sx={{ textAlign: 'center', p: 3, color: '#7a8a9a', fontSize: 12 }}>Belum ada riwayat POSM.</Box>
                        : (
                            <List sx={{ bgcolor: 'transparent' }}>
                                {posmList.map((posm) => {
                                    const kantinStr = String(posm.kantinName || '-');
                                    const avatarText = kantinStr.length >= 2 ? kantinStr.substring(0, 2).toUpperCase() : 'PO';
                                    return (
                                        <Box key={posm.id} sx={{ mb: 1, bgcolor: '#fff', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', border: '1px solid #e6ebf1' }}>
                                            <ListItem sx={{ py: 1.25, px: 1.5 }}>
                                                <Avatar sx={{ bgcolor: BLUE, mr: 1.5, width: 38, height: 38, fontSize: 10, fontWeight: 700 }}>{avatarText}</Avatar>
                                                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, lineHeight: 1.3 }}>{posm.namaSekolah || '-'}</Typography>
                                                    <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1f2d3d', mt: 0.3 }}>{kantinStr}</Typography>
                                                    <Typography sx={{ fontSize: 10, color: '#7a8a9a', mt: 0.3 }}>{toDMY(posm.tanggal)}</Typography>
                                                </Box>
                                                <ListItemSecondaryAction>
                                                    <button onClick={() => onEdit(posm)} style={{ width: 30, height: 30, border: 'none', borderRadius: 7, cursor: 'pointer', background: '#fff3e0', color: ORANGE, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>Edit</button>
                                                </ListItemSecondaryAction>
                                            </ListItem>
                                        </Box>
                                    );
                                })}
                            </List>
                        )}

                <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth
                    PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 2 } }}>
                    <DialogTitle sx={{ color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Preview Foto</Typography>
                        <IconButton onClick={() => setPreviewImage(null)} sx={{ color: '#fff' }}><CloseIcon /></IconButton>
                    </DialogTitle>
                    <DialogContent sx={{ p: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
                        {previewImage && <img src={previewImage} alt="Preview" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 8 }} />}
                    </DialogContent>
                </Dialog>
            </Box>
        );
    }

    /* ================= TAMPILAN FORM ================= */
    return (
        <Box sx={{ maxWidth: 540, mx: 'auto', p: '14px 12px 40px', bgcolor: BG, minHeight: '100vh' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
                <button onClick={() => setView('list')} style={{ width: 32, height: 32, border: 'none', borderRadius: 8, cursor: 'pointer', background: '#fff', color: BLUE, fontSize: 18, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>←</button>
                <Box sx={{ ml: 1, flexGrow: 1, textAlign: 'center' }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, color: BLUE, lineHeight: 1.2 }}>{isEditMode ? 'Edit POSM (Read Only)' : 'Input POSM Baru'}</Typography>
                    {isEditMode && <Typography sx={{ fontSize: 10.5, color: '#7a8a9a', mt: 0.2 }}>Hanya bisa ubah foto</Typography>}
                </Box>
            </Box>

            {message.text && <Alert severity={message.type} sx={{ mb: 1.5, borderRadius: 1.5, fontSize: 12 }}>{message.text}</Alert>}

            <form onSubmit={onSubmit}>
                {/* Section 1: Info Transaksi */}
                <Accordion expanded={expandedSections.s1} onChange={() => toggleSection('s1')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>1. Info Transaksi (Otomatis)</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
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
                        </Box>
                    </AccordionDetails>
                </Accordion>

                {/* Section 2: Sekolah & Kantin */}
                <Accordion expanded={expandedSections.s2} onChange={() => toggleSection('s2')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>2. Pilih Sekolah & Kantin *</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            {isEditMode ? (
                                <>
                                    <TextField label="Nama Sekolah" value={formData.namaSekolah} disabled size="small" fullWidth sx={tfDisabled} />
                                    <TextField label="Nama Kantin" value={formData.kantinName} disabled size="small" fullWidth sx={tfDisabled} />
                                </>
                            ) : (
                                <>
                                    <AutocompleteField label="Nama Sekolah" value={formData.namaSekolah} options={daftarSekolah} loading={loadingSekolah} onChange={(v) => setFormData(p => ({ ...p, namaSekolah: v || '', kantinName: '' }))} />
                                    <AutocompleteField label="Nama Kantin" value={formData.kantinName} options={daftarKantin} loading={loadingKantin} disabled={!formData.namaSekolah} placeholder={formData.namaSekolah ? 'Cari kantin...' : 'Pilih sekolah dulu'} onChange={(v) => setFormData(p => ({ ...p, kantinName: v || '' }))} />
                                </>
                            )}
                        </Box>
                    </AccordionDetails>
                </Accordion>

                {/* Section 3: Foto Absen */}
                <Accordion expanded={expandedSections.s3} onChange={() => toggleSection('s3')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>3. Foto Absen di Kantin</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5 }}>
                        <Upload field="fotoAbsen" label="Foto Absen Survey" />
                    </AccordionDetails>
                </Accordion>

                {/* Section 4: Stiker Chiller */}
                <Accordion expanded={expandedSections.s4} onChange={() => toggleSection('s4')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>4. Stiker Chiller</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: BLUE, mb: 1, textAlign: 'center' }}>Status Pemasangan</Typography>
                            {isEditMode ? (
                                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}><StatusChip value={formData.stikerChiller} /></Box>
                            ) : (
                                <FormControl component="fieldset" sx={{ mb: 1, width: '100%', display: 'flex', alignItems: 'center' }}>
                                    <RadioGroup row value={formData.stikerChiller} onChange={(e) => setFormData({ ...formData, stikerChiller: e.target.value })} sx={{ justifyContent: 'center' }}>
                                        <FormControlLabel value="Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Terpasang</Typography>} />
                                        <FormControlLabel value="Tidak Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Tidak Terpasang</Typography>} />
                                    </RadioGroup>
                                </FormControl>
                            )}
                            {formData.stikerChiller === 'Tidak Terpasang' && (
                                <TextField label="Alasan Tidak Terpasang" name="alasanStikerChiller" value={formData.alasanStikerChiller} onChange={handleChange} size="small" fullWidth multiline rows={2} sx={isEditMode ? tfDisabled : tfNormal} disabled={isEditMode} />
                            )}
                        </Box>
                        <Upload field="fotoStikerChiller" label="Foto After Terpasang" />
                    </AccordionDetails>
                </Accordion>

                {/* Section 5: Banner Kantin */}
                <Accordion expanded={expandedSections.s5} onChange={() => toggleSection('s5')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>5. Banner Kantin</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: BLUE, mb: 1, textAlign: 'center' }}>Status Pemasangan</Typography>
                            {isEditMode ? (
                                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}><StatusChip value={formData.bannerKantin} /></Box>
                            ) : (
                                <FormControl component="fieldset" sx={{ mb: 1, width: '100%', display: 'flex', alignItems: 'center' }}>
                                    <RadioGroup row value={formData.bannerKantin} onChange={(e) => setFormData({ ...formData, bannerKantin: e.target.value })} sx={{ justifyContent: 'center' }}>
                                        <FormControlLabel value="Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Terpasang</Typography>} />
                                        <FormControlLabel value="Tidak Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Tidak Terpasang</Typography>} />
                                    </RadioGroup>
                                </FormControl>
                            )}
                            {formData.bannerKantin === 'Tidak Terpasang' && (
                                <TextField label="Alasan Tidak Terpasang" name="alasanBannerKantin" value={formData.alasanBannerKantin} onChange={handleChange} size="small" fullWidth multiline rows={2} sx={isEditMode ? tfDisabled : tfNormal} disabled={isEditMode} />
                            )}
                        </Box>
                        <Upload field="fotoBannerKantin" label="Foto After Terpasang" />
                    </AccordionDetails>
                </Accordion>

                {/* Section 6: Taplak Meja */}
                <Accordion expanded={expandedSections.s6} onChange={() => toggleSection('s6')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>6. Taplak Meja</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: BLUE, mb: 1, textAlign: 'center' }}>Status Pemasangan</Typography>
                            {isEditMode ? (
                                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}><StatusChip value={formData.taplakMeja} /></Box>
                            ) : (
                                <FormControl component="fieldset" sx={{ mb: 1, width: '100%', display: 'flex', alignItems: 'center' }}>
                                    <RadioGroup row value={formData.taplakMeja} onChange={(e) => setFormData({ ...formData, taplakMeja: e.target.value })} sx={{ justifyContent: 'center' }}>
                                        <FormControlLabel value="Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Terpasang</Typography>} />
                                        <FormControlLabel value="Tidak Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Tidak Terpasang</Typography>} />
                                    </RadioGroup>
                                </FormControl>
                            )}
                            {formData.taplakMeja === 'Terpasang' && (
                                <TextField label="Jumlah Taplak" name="jumlahTaplak" value={formData.jumlahTaplak} onChange={handleNumber} size="small" fullWidth type="tel" sx={isEditMode ? tfDisabled : tfNormal} disabled={isEditMode} />
                            )}
                            {formData.taplakMeja === 'Tidak Terpasang' && (
                                <TextField label="Alasan Tidak Terpasang" name="alasanTaplakMeja" value={formData.alasanTaplakMeja} onChange={handleChange} size="small" fullWidth multiline rows={2} sx={isEditMode ? tfDisabled : tfNormal} disabled={isEditMode} />
                            )}
                        </Box>
                        <Upload field="fotoTaplakMeja" label="Foto After Terpasang" />
                    </AccordionDetails>
                </Accordion>

                {/* Section 7: Floor Mat */}
                <Accordion expanded={expandedSections.s7} onChange={() => toggleSection('s7')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>7. Floor Mat</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: BLUE, mb: 1, textAlign: 'center' }}>Status Pemasangan</Typography>
                            {isEditMode ? (
                                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}><StatusChip value={formData.floorMat} /></Box>
                            ) : (
                                <FormControl component="fieldset" sx={{ mb: 1, width: '100%', display: 'flex', alignItems: 'center' }}>
                                    <RadioGroup row value={formData.floorMat} onChange={(e) => setFormData({ ...formData, floorMat: e.target.value })} sx={{ justifyContent: 'center' }}>
                                        <FormControlLabel value="Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Terpasang</Typography>} />
                                        <FormControlLabel value="Tidak Terpasang" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Tidak Terpasang</Typography>} />
                                    </RadioGroup>
                                </FormControl>
                            )}
                            {formData.floorMat === 'Terpasang' && (
                                <TextField label="Jumlah Floor Mat" name="jumlahFloorMat" value={formData.jumlahFloorMat} onChange={handleNumber} size="small" fullWidth type="tel" sx={isEditMode ? tfDisabled : tfNormal} disabled={isEditMode} />
                            )}
                            {formData.floorMat === 'Tidak Terpasang' && (
                                <TextField label="Alasan Tidak Terpasang" name="alasanFloorMat" value={formData.alasanFloorMat} onChange={handleChange} size="small" fullWidth multiline rows={2} sx={isEditMode ? tfDisabled : tfNormal} disabled={isEditMode} />
                            )}
                        </Box>
                        <Upload field="fotoFloorMat" label="Foto After Terpasang" />
                    </AccordionDetails>
                </Accordion>

                <button type="submit" disabled={loadingSubmit} style={{ width: '100%', maxWidth: 360, margin: '14px auto 0', display: 'block', border: 'none', cursor: loadingSubmit ? 'wait' : 'pointer', color: '#fff', background: 'linear-gradient(135deg,' + BLUE + ',' + BLUE_DARK + ')', fontWeight: 700, fontSize: 13.5, padding: 13, borderRadius: 8, boxShadow: '0 4px 14px rgba(0,84,166,0.3)', opacity: loadingSubmit ? 0.7 : 1 }}>
                    {loadingSubmit ? <CircularProgress size={18} color="inherit" /> : null}
                    {loadingSubmit ? 'Menyimpan...' : (isEditMode ? 'Update POSM' : 'Simpan POSM')}
                </button>
            </form>

            {/* LIGHTBOX */}
            <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth
                PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 2 } }}>
                <DialogTitle sx={{ color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Preview Foto</Typography>
                    <IconButton onClick={() => setPreviewImage(null)} sx={{ color: '#fff' }}><CloseIcon /></IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
                    {previewImage && <img src={previewImage} alt="Preview" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 8 }} />}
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