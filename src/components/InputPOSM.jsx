// src/components/InputPOSM.jsx
import React, { useState, useEffect } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, Chip, IconButton, Dialog, DialogContent,
    DialogTitle, Button, FormControlLabel, Radio, RadioGroup,
    FormControl, Divider, Grid
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import EditIcon from '@mui/icons-material/Edit';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { fetchDaftarSekolah, fetchKantinBySekolah } from '../utils/surveySearch';
import { uploadToCloudinary } from '../utils/cloudinary';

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
const getNamaBulan = (date) => ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'][date.getMonth()];

/* ================= HELPER STATUS POSM ================= */
const isTerpasang = (value) => {
    if (!value) return false;
    const v = String(value).toLowerCase().trim();
    return v === 'terpasang' || v === 'ya' || v === 'yes' || v === '1';
};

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
const GREEN = '#10B981', ORANGE = '#F59E0B', RED = '#EF4444', BG = '#F5F7FA';

const cardStyle = {
    borderRadius: 3,
    border: '1px solid #E8ECF1',
    boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
    mb: 1.5,
};

const sectionTitleStyle = {
    fontSize: 13,
    fontWeight: 700,
    color: '#1A1A1A',
    mb: 1.5,
    display: 'flex',
    alignItems: 'center',
    gap: 1,
};

const tfNormal = {
    mb: 1.5,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: 'white' },
    '& .MuiInputLabel-root': { fontSize: 11, color: '#8B95A5' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: BLUE },
    '& .Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: BLUE, borderWidth: 2 },
};

const tfDisabled = {
    mb: 1.5,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: '#F9FAFB' },
    '& .MuiInputBase-input.Mui-disabled': {
        color: '#1A1A1A !important',
        WebkitTextFillColor: '#1A1A1A !important',
        opacity: 1,
        fontWeight: 500,
    },
    '& .MuiInputLabel-root.Mui-disabled': {
        color: '#8B95A5 !important',
        WebkitTextFillColor: '#8B95A5 !important',
        opacity: 1,
        fontSize: 11,
    },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' },
};

/* ================= STATE AWAL ================= */
const getInitialFormData = (user) => {
    const now = new Date();
    return {
        timestamp: now.toISOString(),
        tanggal: toDMY(now),
        bulan: getNamaBulan(now),
        tahun: String(now.getFullYear()),
        userid: user?.uid || user?.userid || '',
        namaPersonil: user?.nama || '',
        role: user?.role || '',
        area: user?.area || '',
        region: user?.region || '',
        namaSekolah: '',
        kantinName: '',
        fotoAbsen: '',
        stikerChiller: '',
        alasanStikerChiller: '',
        fotoStikerChiller: '',
        bannerKantin: '',
        alasanBannerKantin: '',
        fotoBannerKantin: '',
        taplakMeja: '',
        jumlahTaplak: '',
        alasanTaplakMeja: '',
        fotoTaplakMeja: '',
        floorMat: '',
        jumlahFloorMat: '',
        alasanFloorMat: '',
        fotoFloorMat: '',
    };
};

/* ================= STATUS CHIP ================= */
const StatusChip = ({ value, size = 'small' }) => {
    if (!value) return <Chip label="-" size={size} sx={{ fontSize: 10, height: 22 }} />;
    const v = value.toLowerCase().trim();
    if (v === 'terpasang' || v === 'ya') {
        return (
            <Chip
                icon={<CheckCircleIcon sx={{ fontSize: 14 }} />}
                label={value}
                size={size}
                sx={{ fontSize: 10, height: 22, bgcolor: '#D1FAE5', color: '#065F46', fontWeight: 600, borderRadius: 2 }}
            />
        );
    }
    if (v === 'tidak terpasang' || v === 'tidak') {
        return (
            <Chip
                icon={<CancelIcon sx={{ fontSize: 14 }} />}
                label={value}
                size={size}
                sx={{ fontSize: 10, height: 22, bgcolor: '#FEE2E2', color: '#991B1B', fontWeight: 600, borderRadius: 2 }}
            />
        );
    }
    return <Chip label={value} size={size} sx={{ fontSize: 10, height: 22 }} />;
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
    const [previewImage, setPreviewImage] = useState(null);

    const isEditMode = editingId !== null;

    /* ---------- FETCH RIWAYAT ---------- */
    const fetchUserPOSM = async () => {
        setLoadingList(true);
        try {
            const uid = user?.uid || user?.userid;
            if (!uid) return;
            const snap = await get(query(ref(db, 'posm_data'), orderByChild('userid'), equalTo(uid)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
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
        const f = e.target.files[0];
        if (!f) return;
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
        setFormData({ ...posm, tanggal: toDMY(posm.tanggal) || toDMY(new Date()) });
        setView('form');
        setMessage({ type: '', text: '' });
    };

    const onNew = () => {
        setEditingId(null);
        setFormData(getInitialFormData(user));
        setView('form');
        setMessage({ type: '', text: '' });
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        setLoadingSubmit(true);
        setMessage({ type: '', text: '' });

        if (!formData.namaSekolah || !formData.kantinName) {
            setMessage({ type: 'error', text: 'Sekolah dan Kantin wajib diisi.' });
            setLoadingSubmit(false);
            return;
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

    /* ---------- UPLOAD WIDGET (Kamera + Galeri) ---------- */
    const Upload = ({ field, label }) => (
        <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75, textAlign: 'center' }}>
                {label}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <label style={{
                    flex: 1,
                    border: '2px dashed #D1D5DB',
                    background: '#F9FAFB',
                    color: BLUE,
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
                }}>
                    Kamera
                    <input type="file" hidden accept="image/*" capture="environment" onChange={(e) => handleFile(e, field)} />
                </label>
                <label style={{
                    flex: 1,
                    border: '2px dashed #D1D5DB',
                    background: '#F9FAFB',
                    color: BLUE,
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
                }}>
                    Galeri
                    <input type="file" hidden accept="image/*" onChange={(e) => handleFile(e, field)} />
                </label>
            </Box>

            {uploading[field] !== undefined && (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                    <CircularProgress size={14} sx={{ color: BLUE }} />
                    <Typography sx={{ fontSize: 10, color: BLUE }}>Upload {uploading[field]}%</Typography>
                </Box>
            )}

            {formData[field] && (
                <Box
                    sx={{
                        position: 'relative',
                        borderRadius: 2,
                        overflow: 'hidden',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                        maxWidth: 200,
                        mx: 'auto',
                        border: '1px solid #E8ECF1',
                        cursor: 'pointer',
                    }}
                    onClick={() => setPreviewImage(formData[field])}
                >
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

    /* ---------- STATUS SECTION (untuk POSM items) ---------- */
    const StatusSection = ({ title, color, statusField, alasanField, jumlahField, fotoField }) => (
        <Box sx={{ mb: 2 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6B7280', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {title}
            </Typography>

            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 1 }}>Status Pemasangan</Typography>
            {isEditMode ? (
                <Box sx={{ mb: 1.5, display: 'flex', justifyContent: 'center' }}>
                    <StatusChip value={formData[statusField]} />
                </Box>
            ) : (
                <FormControl component="fieldset" sx={{ mb: 1.5, width: '100%', display: 'flex', alignItems: 'center' }}>
                    <RadioGroup row value={formData[statusField]} onChange={(e) => setFormData({ ...formData, [statusField]: e.target.value })} sx={{ justifyContent: 'center' }}>
                        <FormControlLabel value="Terpasang" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: GREEN } }} />} label={<Typography sx={{ fontSize: 12 }}>Terpasang</Typography>} />
                        <FormControlLabel value="Tidak Terpasang" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: ORANGE } }} />} label={<Typography sx={{ fontSize: 12 }}>Tidak Terpasang</Typography>} />
                    </RadioGroup>
                </FormControl>
            )}

            {formData[statusField] === 'Terpasang' && jumlahField && (
                <TextField
                    label={`Jumlah ${title}`}
                    name={jumlahField}
                    value={formData[jumlahField]}
                    onChange={handleNumber}
                    size="small"
                    fullWidth
                    type="tel"
                    disabled={isEditMode}
                    sx={isEditMode ? tfDisabled : tfNormal}
                />
            )}

            {formData[statusField] === 'Tidak Terpasang' && alasanField && (
                <TextField
                    label="Alasan Tidak Terpasang"
                    name={alasanField}
                    value={formData[alasanField]}
                    onChange={handleChange}
                    size="small"
                    fullWidth
                    multiline
                    rows={2}
                    disabled={isEditMode}
                    sx={isEditMode ? tfDisabled : tfNormal}
                />
            )}

            <Upload field={fotoField} label={`Foto ${title}`} />
        </Box>
    );

    /* ================= TAMPILAN LIST ================= */
    if (view === 'list') {
        return (
            <Box>
                <Box sx={{ mb: 2 }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.5 }}>Riwayat POSM Saya</Typography>
                    <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Kelola data POSM Anda</Typography>
                </Box>

                {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}

                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <Button
                        variant="contained"
                        startIcon={<EditIcon sx={{ fontSize: 16 }} />}
                        onClick={onNew}
                        fullWidth
                        sx={{
                            bgcolor: BLUE,
                            '&:hover': { bgcolor: BLUE_DARK },
                            borderRadius: 2,
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: 13,
                            py: 1.2,
                            boxShadow: '0 4px 12px rgba(0,84,166,0.2)',
                        }}
                    >
                        + Input POSM Baru
                    </Button>
                </Box>

                {loadingList ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                        <CircularProgress size={28} sx={{ color: BLUE }} />
                    </Box>
                ) : posmList.length === 0 ? (
                    <Card sx={cardStyle}>
                        <CardContent sx={{ p: 4, textAlign: 'center' }}>
                            <Typography sx={{ fontSize: 13, color: '#8B95A5' }}>Belum ada riwayat POSM.</Typography>
                        </CardContent>
                    </Card>
                ) : (
                    posmList.map((posm) => {
                        const kantinStr = String(posm.kantinName || '-');
                        const allTerpasang =
                            isTerpasang(posm.stikerChiller) &&
                            isTerpasang(posm.bannerKantin) &&
                            isTerpasang(posm.taplakMeja) &&
                            isTerpasang(posm.floorMat);
                        const borderColor = allTerpasang ? '#D1FAE5' : '#FEF3C7';

                        return (
                            <Card
                                key={posm.id}
                                sx={{
                                    ...cardStyle,
                                    cursor: 'pointer',
                                    borderLeft: `4px solid ${borderColor}`,
                                    transition: 'all 0.2s',
                                    '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' },
                                }}
                                onClick={() => onEdit(posm)}
                            >
                                <CardContent sx={{ p: 1.5 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, lineHeight: 1.3, mb: 0.5 }}>
                                                {posm.namaSekolah || '-'}
                                            </Typography>
                                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>
                                                {kantinStr}
                                            </Typography>
                                            <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>
                                                {toDMY(posm.tanggal)}
                                            </Typography>
                                            <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
                                                <StatusChip value={posm.stikerChiller} size="small" />
                                                <StatusChip value={posm.bannerKantin} size="small" />
                                                <StatusChip value={posm.taplakMeja} size="small" />
                                                <StatusChip value={posm.floorMat} size="small" />
                                            </Box>
                                        </Box>
                                        <Box sx={{ ml: 1, flexShrink: 0 }}>
                                            <IconButton sx={{ color: BLUE, bgcolor: BLUE_SOFT, width: 36, height: 36 }}>
                                                <EditIcon sx={{ fontSize: 18 }} />
                                            </IconButton>
                                        </Box>
                                    </Box>
                                </CardContent>
                            </Card>
                        );
                    })
                )}

                {/* LIGHTBOX */}
                <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth
                    PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 3 } }}>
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
        <Box>
            {/* Header dengan Tombol Back */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <IconButton
                    onClick={() => { setView('list'); setEditingId(null); setFormData(getInitialFormData(user)); }}
                    sx={{
                        color: '#6B7280',
                        bgcolor: 'white',
                        border: '1px solid #E8ECF1',
                        width: 36,
                        height: 36,
                        mr: 1.5,
                        '&:hover': { bgcolor: '#F9FAFB' },
                    }}
                >
                    <ChevronLeftIcon sx={{ fontSize: 20 }} />
                </IconButton>
                <Box sx={{ flexGrow: 1 }}>
                    <Typography sx={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', lineHeight: 1.2 }}>
                        {isEditMode ? 'Edit POSM' : 'Input POSM Baru'}
                    </Typography>
                    <Typography sx={{ fontSize: 11, color: '#8B95A5', mt: 0.25 }}>
                        {isEditMode ? 'Hanya bisa ubah foto' : 'Isi data POSM dengan lengkap'}
                    </Typography>
                </Box>
            </Box>

            {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}

            <form onSubmit={onSubmit}>
                {/* Section 1: Info Personil */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: BLUE }} />
                            1. Info Personil (Otomatis)
                        </Typography>
                        <Grid container spacing={1.5}>
                            <Grid size={12}>
                                <TextField label="Tanggal" value={formData.tanggal} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Bulan" value={formData.bulan} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Tahun" value={formData.tahun} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                            <Grid size={12}><Divider sx={{ my: 1 }} /></Grid>
                            <Grid size={12}>
                                <TextField label="User ID" value={formData.userid} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                            <Grid size={12}>
                                <TextField label="Nama Personil" value={formData.namaPersonil} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Role" value={formData.role} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Area" value={formData.area} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                            <Grid size={12}>
                                <TextField label="Region" value={formData.region} disabled size="small" fullWidth sx={tfDisabled} />
                            </Grid>
                        </Grid>
                    </CardContent>
                </Card>

                {/* Section 2: Sekolah & Kantin */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: GREEN }} />
                            2. Pilih Sekolah & Kantin *
                        </Typography>
                        {isEditMode ? (
                            <>
                                <TextField label="Nama Sekolah" value={formData.namaSekolah} disabled size="small" fullWidth sx={tfDisabled} />
                                <TextField label="Nama Kantin" value={formData.kantinName} disabled size="small" fullWidth sx={tfDisabled} />
                            </>
                        ) : (
                            <>
                                <AutocompleteField
                                    label="Nama Sekolah"
                                    value={formData.namaSekolah}
                                    options={daftarSekolah}
                                    loading={loadingSekolah}
                                    onChange={(v) => setFormData(p => ({ ...p, namaSekolah: v || '', kantinName: '' }))}
                                />
                                <AutocompleteField
                                    label="Nama Kantin"
                                    value={formData.kantinName}
                                    options={daftarKantin}
                                    loading={loadingKantin}
                                    disabled={!formData.namaSekolah}
                                    placeholder={formData.namaSekolah ? 'Cari kantin...' : 'Pilih sekolah dulu'}
                                    onChange={(v) => setFormData(p => ({ ...p, kantinName: v || '' }))}
                                />
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* Section 3: Foto Absen */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#8B5CF6' }} />
                            3. Foto Absen di Kantin
                        </Typography>
                        <Upload field="fotoAbsen" label="Foto Absen Survey" />
                    </CardContent>
                </Card>

                {/* Section 4: Stiker Chiller */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#EC4899' }} />
                            4. Stiker Chiller
                        </Typography>
                        <StatusSection
                            title="Stiker Chiller"
                            color="#EC4899"
                            statusField="stikerChiller"
                            alasanField="alasanStikerChiller"
                            fotoField="fotoStikerChiller"
                        />
                    </CardContent>
                </Card>

                {/* Section 5: Banner Kantin */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#F59E0B' }} />
                            5. Banner Kantin
                        </Typography>
                        <StatusSection
                            title="Banner Kantin"
                            color="#F59E0B"
                            statusField="bannerKantin"
                            alasanField="alasanBannerKantin"
                            fotoField="fotoBannerKantin"
                        />
                    </CardContent>
                </Card>

                {/* Section 6: Taplak Meja */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#10B981' }} />
                            6. Taplak Meja
                        </Typography>
                        <StatusSection
                            title="Taplak Meja"
                            color="#10B981"
                            statusField="taplakMeja"
                            alasanField="alasanTaplakMeja"
                            jumlahField="jumlahTaplak"
                            fotoField="fotoTaplakMeja"
                        />
                    </CardContent>
                </Card>

                {/* Section 7: Floor Mat */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#3B82F6' }} />
                            7. Floor Mat
                        </Typography>
                        <StatusSection
                            title="Floor Mat"
                            color="#3B82F6"
                            statusField="floorMat"
                            alasanField="alasanFloorMat"
                            jumlahField="jumlahFloorMat"
                            fotoField="fotoFloorMat"
                        />
                    </CardContent>
                </Card>

                {/* Submit Button */}
                <Button
                    type="submit"
                    variant="contained"
                    fullWidth
                    disabled={loadingSubmit}
                    sx={{
                        bgcolor: BLUE,
                        '&:hover': { bgcolor: BLUE_DARK },
                        borderRadius: 2,
                        textTransform: 'none',
                        fontWeight: 700,
                        fontSize: 14,
                        py: 1.5,
                        boxShadow: '0 4px 16px rgba(0,84,166,0.25)',
                        mb: 2,
                    }}
                >
                    {loadingSubmit ? <CircularProgress size={20} color="inherit" /> : null}
                    {loadingSubmit ? 'Menyimpan...' : (isEditMode ? 'Update POSM' : 'Simpan POSM')}
                </Button>
            </form>

            {/* LIGHTBOX */}
            <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth
                PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 3 } }}>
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
            options={mergedOptions}
            loading={loading}
            disabled={disabled}
            value={current}
            onChange={(e, v) => onChange(v)}
            autoSelect={false}
            sx={{ mb: 1.5 }}
            renderInput={(params) => (
                <TextField
                    {...params}
                    label={label}
                    placeholder={placeholder}
                    required
                    size="small"
                    sx={{
                        '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2 },
                        '& .MuiInputLabel-root': { fontSize: 11 },
                        ...(disabled ? {
                            '& .MuiInputBase-input.Mui-disabled': { color: '#000 !important', WebkitTextFillColor: '#000 !important', opacity: 1, fontWeight: 600 },
                            '& .MuiInputLabel-root.Mui-disabled': { color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600 },
                            '& .MuiOutlinedInput-notchedOutline': { borderColor: '#bbdefb', bgcolor: BLUE_SOFT },
                        } : {}),
                    }}
                    InputProps={{
                        ...params.InputProps,
                        endAdornment: (
                            <>
                                {loading ? <CircularProgress size={14} /> : null}
                                {params.InputProps?.endAdornment}
                            </>
                        ),
                    }}
                />
            )}
        />
    );
}

// Import tambahan
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import { Autocomplete } from '@mui/material';