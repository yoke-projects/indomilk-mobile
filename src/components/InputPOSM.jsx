// src/components/InputPOSM.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, IconButton, Dialog, DialogContent,
    DialogTitle, Button, Divider, Grid, LinearProgress,
    FormControlLabel, Radio, RadioGroup, FormControl,
    Autocomplete, Tooltip, Select, MenuItem, InputLabel
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import EditIcon from '@mui/icons-material/Edit';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import SearchIcon from '@mui/icons-material/Search';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import CampaignIcon from '@mui/icons-material/Campaign';
import ChairIcon from '@mui/icons-material/Chair';
import LayersIcon from '@mui/icons-material/Layers';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get, onValue } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { uploadToCloudinary } from '../utils/cloudinary';

/* ================= HELPER AMAN ================= */
const toStr = (v) => (v == null ? '' : String(v));

/* ================= HELPER TANGGAL ================= */
const pad = (n) => String(n).padStart(2, '0');
const toDMY = (v) => {
    if (v == null || v === '') return '-';
    const s = toStr(v);
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; }
    const dt = new Date(v);
    return isNaN(dt) ? '-' : `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;
};
const getNamaBulan = (date) => ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'][date.getMonth()];

/* ================= HELPER STATUS ================= */
const isTerpasang = (value) => {
    if (!value) return false;
    const v = toStr(value).toLowerCase().trim();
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
const GREEN = '#10B981', ORANGE = '#F59E0B', RED = '#EF4444';
const cardStyle = { borderRadius: 3, border: '1px solid #E8ECF1', boxShadow: '0 2px 12px rgba(0,0,0,0.04)', mb: 1.5 };
const tfStyle = {
    mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: 'white' },
    '& .MuiInputLabel-root': { fontSize: 11, color: '#8B95A5' }, '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' },
};
const tfDisabled = {
    mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: '#F9FAFB' },
    '& .MuiInputBase-input.Mui-disabled': { color: '#1A1A1A !important', WebkitTextFillColor: '#1A1A1A !important', opacity: 1, fontWeight: 500 },
    '& .MuiInputLabel-root.Mui-disabled': { color: '#8B95A5 !important', WebkitTextFillColor: '#8B95A5 !important', opacity: 1, fontSize: 11 },
};

/* ================= SECTION TITLE ================= */
const SectionTitle = ({ dotColor, children }) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: dotColor, flexShrink: 0 }} />
        <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1A1A1A' }}>{children}</Typography>
    </Box>
);

/* ================= DEFINISI ITEM POSM ================= */
const POSM_ITEMS = [
    { key: 'stikerChiller', label: 'Stiker', icon: AcUnitIcon, color: '#3b82f6' },
    { key: 'bannerKantin', label: 'Banner', icon: CampaignIcon, color: '#8b5cf6' },
    { key: 'taplakMeja', label: 'Taplak', icon: ChairIcon, color: '#f59e0b' },
    { key: 'floorMat', label: 'Floor Mat', icon: LayersIcon, color: '#ec4899' },
    { key: 'tray', label: 'Tray', icon: RestaurantMenuIcon, color: '#14b8a6' },
];

/* ================= STATE AWAL (User ID default KOSONG) ================= */
const getInitialFormData = (user) => {
    const now = new Date();
    return {
        timestamp: now.toISOString(),
        tanggal: toDMY(now), bulan: getNamaBulan(now), tahun: String(now.getFullYear()),
        userid: '', namaPersonil: '', role: '', area: '', region: '',
        namaSekolah: '', kantinName: '',
        fotoAbsen: '',
        stikerChiller: '', alasanStikerChiller: '', fotoStikerChiller: '',
        bannerKantin: '', alasanBannerKantin: '', fotoBannerKantin: '',
        taplakMeja: '', jumlahTaplak: '', alasanTaplakMeja: '', fotoTaplakMeja: '',
        floorMat: '', jumlahFloorMat: '', alasanFloorMat: '', fotoFloorMat: '',
        tray: '', jumlahTray: '', alasanTray: '', fotoTray: '',
    };
};

/* ================= AUTOCOMPLETE FIELD (MUI v9 COMPATIBLE) ================= */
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
            freeSolo
            sx={{ mb: 1.5 }}
            renderInput={(params) => (
                <TextField
                    {...params}
                    label={label}
                    placeholder={placeholder}
                    required
                    size="small"
                    disabled={disabled}
                    sx={{
                        '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2 },
                        '& .MuiInputLabel-root': { fontSize: 11 },
                        ...(disabled ? {
                            '& .MuiInputBase-input.Mui-disabled': { color: '#000 !important', WebkitTextFillColor: '#000 !important', opacity: 1, fontWeight: 600 },
                            '& .MuiInputLabel-root.Mui-disabled': { color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600 },
                            '& .MuiOutlinedInput-notchedOutline': { borderColor: '#bbdefb', bgcolor: BLUE_SOFT },
                        } : {}),
                    }}
                />
            )}
        />
    );
}

/* ================= KOMPONEN UTAMA ================= */
export default function InputPOSM() {
    const { user } = useAuth();
    const [view, setView] = useState('list');
    const [editingId, setEditingId] = useState(null);
    const [posmList, setPosmList] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [formData, setFormData] = useState(getInitialFormData(user));
    const [daftarUser, setDaftarUser] = useState([]);
    const [loadingUser, setLoadingUser] = useState(false);
    const [daftarSekolah, setDaftarSekolah] = useState([]);
    const [daftarKantin, setDaftarKantin] = useState([]);
    const [loadingSekolah, setLoadingSekolah] = useState(false);
    const [loadingKantin, setLoadingKantin] = useState(false);
    const [uploading, setUploading] = useState({});
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [previewImage, setPreviewImage] = useState(null);
    const [search, setSearch] = useState('');
    const [statusTab, setStatusTab] = useState('all');
    const isEditMode = editingId !== null;
    const userArea = user?.area || '';

    /* ---------- FETCH DAFTAR USER UNTUK DROPDOWN ---------- */
    useEffect(() => {
        if (view !== 'form') return;
        setLoadingUser(true);
        const unsub = onValue(ref(db, 'users'), (snap) => {
            const data = snap.val();
            const list = data ? Object.keys(data).map(uid => ({ uid, ...(data[uid] || {}) })) : [];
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
        return () => unsub();
    }, [view, user]);

    /* ---------- AUTO-FILL NAMA/ROLE/AREA SAAT USER ID DIPILIH ---------- */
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

    /* ---------- FETCH RIWAYAT (by area) ---------- */
    const fetchUserPOSM = async () => {
        setLoadingList(true);
        try {
            if (!userArea) { setPosmList([]); setLoadingList(false); return; }
            const snap = await get(query(ref(db, 'posm_data'), orderByChild('area'), equalTo(userArea)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
            setPosmList(list);
        } catch (e) { console.error(e); }
        finally { setLoadingList(false); }
    };
    useEffect(() => { if (view === 'list') fetchUserPOSM(); }, [view, userArea]);

    /* ---------- HITUNG KEMAJUAN ---------- */
    const getProgress = (posm) => {
        const terpasang = POSM_ITEMS.filter(item => isTerpasang(posm[item.key])).length;
        return { terpasang, total: POSM_ITEMS.length, pct: Math.round((terpasang / POSM_ITEMS.length) * 100) };
    };

    /* ---------- FILTERED LIST ---------- */
    const filteredList = useMemo(() => {
        return posmList.filter(p => {
            if (search.trim()) {
                const q = search.toLowerCase().trim();
                const match = toStr(p.namaSekolah).toLowerCase().includes(q) || toStr(p.kantinName).toLowerCase().includes(q);
                if (!match) return false;
            }
            const prog = getProgress(p);
            if (statusTab === 'lengkap' && prog.terpasang !== prog.total) return false;
            if (statusTab === 'belum' && prog.terpasang === prog.total) return false;
            return true;
        });
    }, [posmList, search, statusTab]);

    /* ---------- FETCH SEKOLAH DARI survei_data (FILTER BY AREA USER) ---------- */
    useEffect(() => {
        if (view !== 'form') return;
        setLoadingSekolah(true);
        get(ref(db, 'survei_data'))
            .then((snap) => {
                const data = snap.val();
                if (!data) { setDaftarSekolah([]); return; }
                const list = Object.values(data);
                const filtered = list.filter(s => {
                    if (!userArea) return true;
                    const sArea = String(s.area || s.region || s.kota || '').toUpperCase().trim();
                    return sArea === userArea.toUpperCase();
                });
                const uniqueSekolah = [...new Set(filtered.map(s => toStr(s.namaSekolah)).filter(n => n))].sort();
                setDaftarSekolah(uniqueSekolah);
            })
            .catch(() => setDaftarSekolah([]))
            .finally(() => setLoadingSekolah(false));
    }, [view, userArea]);

    /* ---------- FETCH KANTIN DARI survei_data (FILTER BY AREA + SEKOLAH) ---------- */
    useEffect(() => {
        if (!formData.namaSekolah || view !== 'form') { setDaftarKantin([]); return; }
        setLoadingKantin(true);
        get(ref(db, 'survei_data'))
            .then((snap) => {
                const data = snap.val();
                if (!data) { setDaftarKantin([]); return; }
                const list = Object.values(data);
                const filtered = list.filter(s => {
                    const sArea = String(s.area || s.region || s.kota || '').toUpperCase().trim();
                    const sSekolah = toStr(s.namaSekolah).trim();
                    const areaMatch = !userArea || sArea === userArea.toUpperCase();
                    const sekolahMatch = sSekolah === formData.namaSekolah.trim();
                    return areaMatch && sekolahMatch;
                });
                const uniqueKantin = [...new Set(filtered.map(s => toStr(s.namaKantin || s.kantinName || s.kantin)).filter(n => n))].sort();
                setDaftarKantin(uniqueKantin);
            })
            .catch(() => setDaftarKantin([]))
            .finally(() => setLoadingKantin(false));
    }, [formData.namaSekolah, view, userArea]);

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

    const onEdit = (posm) => {
        setEditingId(posm.id);
        setFormData({ ...getInitialFormData(user), ...posm, tanggal: toDMY(posm.tanggal) });
        setView('form'); setMessage({ type: '', text: '' });
    };

    const onNew = () => { setEditingId(null); setFormData(getInitialFormData(user)); setView('form'); setMessage({ type: '', text: '' }); };

    const onSubmit = async (e) => {
        e.preventDefault(); setLoadingSubmit(true); setMessage({ type: '', text: '' });
        if (!formData.userid) {
            setMessage({ type: 'error', text: 'User ID wajib dipilih.' }); setLoadingSubmit(false); return;
        }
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

    /* ---------- UPLOAD WIDGET ---------- */
    const Upload = ({ field, label }) => (
        <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75, textAlign: 'center' }}>{label}</Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    📷 Kamera
                    <input type="file" hidden accept="image/*" capture="environment" onChange={(e) => handleFile(e, field)} />
                </label>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    🖼️ Galeri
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

    /* ================= TAMPILAN LIST ================= */
    if (view === 'list') {
        const lengkapCount = posmList.filter(p => getProgress(p).terpasang === getProgress(p).total).length;
        return (
            <Box>
                <Box sx={{ mb: 2 }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.25 }}>POSM Saya</Typography>
                    <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Monitoring material promosi - Area {toStr(user?.area) || '-'}</Typography>
                </Box>
                {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}
                <Card sx={{ mb: 2, borderRadius: 3, border: '1px solid #E8ECF1', overflow: 'hidden' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2 }}>
                        <Box sx={{ width: 44, height: 44, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: lengkapCount === posmList.length && posmList.length > 0 ? '#D1FAE5' : BLUE_SOFT }}>
                            <Typography sx={{ fontSize: 15, fontWeight: 800, color: lengkapCount === posmList.length && posmList.length > 0 ? GREEN : BLUE }}>
                                {posmList.length > 0 ? Math.round((lengkapCount / posmList.length) * 100) : 0}%
                            </Typography>
                        </Box>
                        <Box>
                            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1A1A1A' }}>{lengkapCount} dari {posmList.length} Kantin Lengkap</Typography>
                            <Typography sx={{ fontSize: 11, color: '#8B95A5' }}>{posmList.length - lengkapCount} kantin masih ada POSM belum terpasang</Typography>
                        </Box>
                    </Box>
                </Card>
                <Button variant="contained" fullWidth onClick={onNew} startIcon={<EditIcon sx={{ fontSize: 16 }} />} sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 600, fontSize: 13, py: 1.2, boxShadow: '0 4px 12px rgba(0,84,166,0.2)', mb: 2 }}>+ Input POSM Baru</Button>
                <Card sx={{ ...cardStyle, mb: 1.5 }}>
                    <CardContent sx={{ p: 1.5 }}>
                        <TextField fullWidth size="small" placeholder="Cari sekolah atau kantin..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 999, fontSize: 12 } }} InputProps={{ startAdornment: <SearchIcon sx={{ color: '#8B95A5', fontSize: 18, mr: 0.5 }} /> }} />
                    </CardContent>
                </Card>
                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    {[{ key: 'all', label: 'Semua', count: posmList.length }, { key: 'lengkap', label: 'Lengkap', count: lengkapCount }, { key: 'belum', label: 'Belum Lengkap', count: posmList.length - lengkapCount }].map(tab => (
                        <Button key={tab.key} onClick={() => setStatusTab(tab.key)} sx={{ flex: 1, textTransform: 'none', fontSize: 11.5, fontWeight: 600, py: 0.9, borderRadius: 999, bgcolor: statusTab === tab.key ? BLUE : 'white', color: statusTab === tab.key ? 'white' : '#6B7280', border: '1px solid', borderColor: statusTab === tab.key ? BLUE : '#E8ECF1' }}>{tab.label} ({tab.count})</Button>
                    ))}
                </Box>
                {loadingList ? (<Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} sx={{ color: BLUE }} /></Box>)
                    : filteredList.length === 0 ? (<Card sx={cardStyle}><CardContent sx={{ p: 4, textAlign: 'center' }}><Typography sx={{ fontSize: 13, color: '#8B95A5' }}>Belum ada data POSM yang cocok.</Typography></CardContent></Card>)
                    : filteredList.map((posm) => {
                        const prog = getProgress(posm);
                        const barColor = prog.terpasang === prog.total ? GREEN : prog.terpasang === 0 ? RED : ORANGE;
                        return (
                            <Card key={posm.id} onClick={() => onEdit(posm)} sx={{ ...cardStyle, cursor: 'pointer', borderLeft: `4px solid ${barColor}`, transition: 'all 0.2s', '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)', transform: 'translateY(-1px)' } }}>
                                <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.5 }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: BLUE, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{toStr(posm.namaSekolah) || '-'}</Typography>
                                            <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: '#1A1A1A', mt: 0.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{toStr(posm.kantinName) || '-'}</Typography>
                                        </Box>
                                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); onEdit(posm); }} sx={{ color: BLUE, bgcolor: BLUE_SOFT, width: 34, height: 34 }}><EditIcon sx={{ fontSize: 16 }} /></IconButton>
                                    </Box>
                                    <Typography sx={{ fontSize: 10, color: '#8B95A5', mb: 1.25 }}>{toDMY(posm.tanggal)} - {toStr(posm.namaPersonil) || toStr(posm.userid) || '-'}</Typography>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
                                        <Box sx={{ flex: 1 }}><LinearProgress variant="determinate" value={prog.pct} sx={{ height: 6, borderRadius: 3, bgcolor: '#F3F4F6', '& .MuiLinearProgress-bar': { bgcolor: barColor, borderRadius: 3 } }} /></Box>
                                        <Typography sx={{ fontSize: 11, fontWeight: 700, color: barColor, minWidth: 34, textAlign: 'right' }}>{prog.terpasang}/{prog.total}</Typography>
                                    </Box>
                                    <Box sx={{ display: 'flex', gap: 0.75 }}>
                                        {POSM_ITEMS.map((item) => {
                                            const Icon = item.icon;
                                            const terpasang = isTerpasang(posm[item.key]);
                                            const ada = !!posm[item.key];
                                            return (
                                                <Tooltip key={item.key} title={`${item.label}: ${toStr(posm[item.key]) || 'Belum diisi'}`} arrow>
                                                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25, py: 0.75, borderRadius: 1.5, bgcolor: !ada ? '#F9FAFB' : terpasang ? '#F0FDF4' : '#FEF2F2', border: '1px solid', borderColor: !ada ? '#F3F4F6' : terpasang ? '#BBF7D0' : '#FECACA' }}>
                                                        <Icon sx={{ fontSize: 16, color: !ada ? '#D1D5DB' : terpasang ? GREEN : RED }} />
                                                        <Typography sx={{ fontSize: 8.5, fontWeight: 600, color: !ada ? '#D1D5DB' : '#6B7280' }}>{item.label}</Typography>
                                                    </Box>
                                                </Tooltip>
                                            );
                                        })}
                                    </Box>
                                </CardContent>
                            </Card>
                        );
                    })
                }
                <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 3 } }}>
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
    const prog = getProgress(formData);

    return (
        <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <IconButton onClick={() => { setView('list'); setEditingId(null); setFormData(getInitialFormData(user)); }}
                    sx={{ color: '#6B7280', bgcolor: 'white', border: '1px solid #E8ECF1', width: 36, height: 36, mr: 1.5, '&:hover': { bgcolor: '#F9FAFB' } }}>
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
                {/* 1. Info Personil — User ID dropdown + auto-fill */}
                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <SectionTitle dotColor={BLUE}>1. Info Personil</SectionTitle>
                    <Grid container spacing={1.5}>
                        <Grid size={12}><TextField label="Tanggal" value={formData.tanggal} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={6}><TextField label="Bulan" value={formData.bulan} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={6}><TextField label="Tahun" value={formData.tahun} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={12}><Divider sx={{ my: 1 }} /></Grid>

                        {/* ✅ DROPDOWN USER ID (WAJIB, DEFAULT KOSONG) */}
                        <Grid size={12}>
                            <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                                <InputLabel sx={{ fontSize: 11 }}>User ID *</InputLabel>
                                <Select
                                    value={formData.userid || ''}
                                    onChange={handleUserIdChange}
                                    label="User ID *"
                                    disabled={loadingUser || isEditMode}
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

                        {/* ✅ AUTO-FILL (DISABLED) */}
                        <Grid size={12}>
                            <TextField label="Nama Personil" value={formData.namaPersonil} disabled size="small" fullWidth sx={tfDisabled} placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                        </Grid>
                        <Grid size={6}>
                            <TextField label="Role" value={formData.role} disabled size="small" fullWidth sx={tfDisabled} placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                        </Grid>
                        <Grid size={6}>
                            <TextField label="Area" value={formData.area} disabled size="small" fullWidth sx={tfDisabled} placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                        </Grid>
                    </Grid>
                </CardContent></Card>

                {/* 2. Sekolah & Kantin (FILTER BY AREA) */}
                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <SectionTitle dotColor={GREEN}>2. Pilih Sekolah & Kantin *</SectionTitle>
                    {isEditMode ? (<>
                        <TextField label="Nama Sekolah" value={formData.namaSekolah} disabled size="small" fullWidth sx={tfDisabled} />
                        <TextField label="Nama Kantin" value={formData.kantinName} disabled size="small" fullWidth sx={tfDisabled} />
                    </>) : (<>
                        <AutocompleteField label="Nama Sekolah" value={formData.namaSekolah} options={daftarSekolah} loading={loadingSekolah} onChange={(v) => setFormData(p => ({ ...p, namaSekolah: v || '', kantinName: '' }))} placeholder={daftarSekolah.length === 0 && !loadingSekolah ? 'Tidak ada sekolah di area Anda' : 'Cari sekolah...'} />
                        <AutocompleteField label="Nama Kantin" value={formData.kantinName} options={daftarKantin} loading={loadingKantin} disabled={!formData.namaSekolah} placeholder={formData.namaSekolah ? (daftarKantin.length === 0 && !loadingKantin ? 'Tidak ada kantin di area ini' : 'Cari kantin...') : 'Pilih sekolah dulu'} onChange={(v) => setFormData(p => ({ ...p, kantinName: v || '' }))} />
                    </>)}
                </CardContent></Card>

                {/* 3. Foto Absen */}
                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <SectionTitle dotColor="#8B5CF6">3. Foto Absen di Kantin</SectionTitle>
                    <Upload field="fotoAbsen" label="Foto Absen Survey" />
                </CardContent></Card>

                {/* 4-8. Item POSM (INLINE MAP — anti keyboard hilang) */}
                {POSM_ITEMS.map((item, idx) => {
                    const hasJumlah = item.key === 'taplakMeja' || item.key === 'floorMat' || item.key === 'tray';
                    const jumlahField = item.key === 'taplakMeja' ? 'jumlahTaplak' : item.key === 'floorMat' ? 'jumlahFloorMat' : item.key === 'tray' ? 'jumlahTray' : '';
                    const alasanField = 'alasan' + item.key.charAt(0).toUpperCase() + item.key.slice(1);
                    const fotoField = 'foto' + item.key.charAt(0).toUpperCase() + item.key.slice(1);
                    return (
                        <Card key={item.key} sx={cardStyle}>
                            <CardContent sx={{ p: 2.5 }}>
                                <SectionTitle dotColor={item.color}>{idx + 4}. {item.label}</SectionTitle>
                                <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 1, textAlign: 'center' }}>Status Pemasangan</Typography>
                                <FormControl component="fieldset" sx={{ mb: 1.5, width: '100%', display: 'flex', alignItems: 'center' }}>
                                    <RadioGroup row value={formData[item.key] || ''} onChange={(e) => setFormData({ ...formData, [item.key]: e.target.value })} sx={{ justifyContent: 'center' }}>
                                        <FormControlLabel value="Terpasang" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: GREEN } }} />} label={<Typography sx={{ fontSize: 12 }}>Terpasang</Typography>} />
                                        <FormControlLabel value="Tidak Terpasang" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: RED } }} />} label={<Typography sx={{ fontSize: 12 }}>Tidak Terpasang</Typography>} />
                                    </RadioGroup>
                                </FormControl>
                                {formData[item.key] === 'Terpasang' && hasJumlah && (
                                    <TextField label={`Jumlah ${item.label} Diperlukan`} name={jumlahField} value={formData[jumlahField] || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                                )}
                                {formData[item.key] === 'Tidak Terpasang' && (
                                    <TextField
                                        label="Alasan Tidak Terpasang"
                                        name={alasanField}
                                        value={formData[alasanField] || ''}
                                        onChange={handleChange}
                                        size="small"
                                        fullWidth
                                        multiline
                                        rows={2}
                                        placeholder={`Alasan ${item.label} tidak terpasang...`}
                                        sx={tfStyle}
                                        inputProps={{ autoComplete: 'off' }}
                                    />
                                )}
                                <Upload field={fotoField} label={`Foto After ${item.label}`} />
                            </CardContent>
                        </Card>
                    );
                })}

                {/* Progress ringkas */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1A1A1A' }}>Progress Pemasangan</Typography>
                            <Typography sx={{ fontSize: 13, fontWeight: 800, color: prog.terpasang === prog.total ? GREEN : ORANGE }}>{prog.terpasang}/{prog.total}</Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={prog.pct}
                            sx={{ height: 8, borderRadius: 4, bgcolor: '#F3F4F6', '& .MuiLinearProgress-bar': { bgcolor: prog.terpasang === prog.total ? GREEN : ORANGE, borderRadius: 4 } }} />
                    </CardContent>
                </Card>

                <Button type="submit" variant="contained" fullWidth disabled={loadingSubmit}
                    sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 700, fontSize: 14, py: 1.5, boxShadow: '0 4px 16px rgba(0,84,166,0.25)', mb: 2 }}>
                    {loadingSubmit ? <CircularProgress size={20} color="inherit" /> : null}
                    {loadingSubmit ? 'Menyimpan...' : (isEditMode ? 'Update POSM' : 'Simpan POSM')}
                </Button>
            </form>

            {/* LIGHTBOX */}
            <Dialog open={!!previewImage} onClose={() => setPreviewImage(null)} maxWidth="md" fullWidth PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.95)', borderRadius: 3 } }}>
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