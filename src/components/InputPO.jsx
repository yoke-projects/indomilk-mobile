// src/components/InputPO.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, Chip, IconButton, Dialog, DialogContent,
    DialogTitle, Button, Divider, Grid, Autocomplete,
    Select, MenuItem, InputLabel, FormControl
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import EditIcon from '@mui/icons-material/Edit';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import SearchIcon from '@mui/icons-material/Search';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get, onValue } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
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
const GREEN = '#4CAF50', ORANGE = '#FF9800', RED = '#EF4444';
const cardStyle = { borderRadius: 3, border: '1px solid #E8ECF1', boxShadow: '0 2px 12px rgba(0,0,0,0.04)', mb: 1.5 };
const sectionTitleStyle = { fontSize: 13, fontWeight: 700, color: '#1A1A1A', mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 };
const tfNormal = { mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: 'white' }, '& .MuiInputLabel-root': { fontSize: 11, color: '#8B95A5' }, '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' } };
const tfDisabled = { mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: '#F9FAFB' }, '& .MuiInputBase-input.Mui-disabled': { color: '#1A1A1A !important', WebkitTextFillColor: '#1A1A1A !important', opacity: 1, fontWeight: 500 }, '& .MuiInputLabel-root.Mui-disabled': { color: '#8B95A5 !important', WebkitTextFillColor: '#8B95A5 !important', opacity: 1, fontSize: 11 } };

/* ================= STATE AWAL ================= */
const getInitialFormData = (user) => {
    const now = new Date();
    return {
        timestamp: now.toISOString(), tanggal: toDMY(now), bulan: getNamaBulan(now), tahun: String(now.getFullYear()),
        userid: '', namaPersonil: '', role: '', area: '', region: '',
        namaSekolah: '', namaKantin: '', nomorPO: '', tanggalPembuatanPO: toDMY(now),
        uhtCokelat: '', uhtCokelatLess: '', uhtStroberi: '', uhtVanila: '', uhtFullCream: '',
        botolStroberi: '', botolCokelat: '', botolMelon: '',
        yogurtOriginal: '', yogurtBlueberry: '', yogurtStrawberry: '',
        fotoSuratPO: '', estimasiPengiriman: '',
    };
};

const calculateAllTotals = (row) => {
    const uhtKeys = ['uhtCokelat', 'uhtCokelatLess', 'uhtStroberi', 'uhtVanila', 'uhtFullCream'];
    const botolKeys = ['botolStroberi', 'botolCokelat', 'botolMelon'];
    const yogurtKeys = ['yogurtOriginal', 'yogurtBlueberry', 'yogurtStrawberry'];
    const totalUHT = uhtKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
    const totalBotol = botolKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
    const totalYogurt = yogurtKeys.reduce((sum, k) => sum + (Number(row[k]) || 0), 0);
    return { totalUHT, totalBotolCair: totalBotol, totalYogurt, totalQty: totalUHT + totalBotol + totalYogurt };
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
                <TextField {...params} label={label} placeholder={placeholder} required size="small" disabled={disabled}
                    sx={{
                        '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2 },
                        '& .MuiInputLabel-root': { fontSize: 11 },
                        ...(disabled ? {
                            '& .MuiInputBase-input.Mui-disabled': { color: '#000 !important', WebkitTextFillColor: '#000 !important', opacity: 1, fontWeight: 600 },
                            '& .MuiInputLabel-root.Mui-disabled': { color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600 },
                            '& .MuiOutlinedInput-notchedOutline': { borderColor: '#bbdefb', bgcolor: BLUE_SOFT },
                        } : {}),
                    }} />
            )}
        />
    );
}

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
    const [daftarUser, setDaftarUser] = useState([]);
    const [loadingSekolah, setLoadingSekolah] = useState(false);
    const [loadingKantin, setLoadingKantin] = useState(false);
    const [loadingUser, setLoadingUser] = useState(false);
    const [uploading, setUploading] = useState({});
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [previewImage, setPreviewImage] = useState(null);
    const [search, setSearch] = useState('');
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
            console.error(err);
            setDaftarUser([]);
            setLoadingUser(false);
        });
        return () => unsub();
    }, [view, user]);

    /* ---------- AUTO-FILL SAAT USER ID DIPILIH ---------- */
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

    /* ---------- FETCH RIWAYAT (FILTER BY AREA) ---------- */
    const fetchUserPOs = async () => {
        setLoadingList(true);
        try {
            if (!userArea) { setPoList([]); setLoadingList(false); return; }
            const snap = await get(query(ref(db, 'po_data'), orderByChild('area'), equalTo(userArea)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
            setPoList(list);
        } catch (e) { console.error(e); }
        finally { setLoadingList(false); }
    };
    useEffect(() => { if (view === 'list') fetchUserPOs(); }, [view, userArea]);

    /* ---------- SEARCH FILTER ---------- */
    const filteredPOs = useMemo(() => {
        if (!search.trim()) return poList;
        const q = search.toLowerCase().trim();
        return poList.filter(p =>
            (p.namaSekolah || '').toLowerCase().includes(q) ||
            (p.namaKantin || '').toLowerCase().includes(q) ||
            (p.nomorPO || '').toLowerCase().includes(q) ||
            (p.namaPersonil || '').toLowerCase().includes(q)
        );
    }, [poList, search]);

    /* ---------- AUTO NOMOR PO ---------- */
    useEffect(() => {
        if (isEditMode || !formData.namaSekolah || !formData.namaKantin) return;
        (async () => {
            const uid = formData.userid || user?.uid || user?.userid || 'USER';
            const snap = await get(query(ref(db, 'po_data'), orderByChild('userid'), equalTo(uid)));
            const cnt = snap.exists() ? Object.keys(snap.val()).length : 0;
            const urut = String(cnt + 1).padStart(2, '0');
            setFormData(p => ({ ...p, nomorPO: `${urut}/PO/${uid}/${formData.namaSekolah}/${formData.namaKantin}/${formData.bulan}/${formData.tahun}` }));
        })();
    }, [isEditMode, formData.namaSekolah, formData.namaKantin, formData.bulan, formData.tahun, formData.userid, user]);

    /* ---------- FETCH SEKOLAH DARI survei_data (FILTER BY AREA USER) ---------- */
    useEffect(() => {
        if (view === 'form' && !isEditMode) {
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
                    const uniqueSekolah = [...new Set(filtered.map(s => String(s.namaSekolah || '').trim()).filter(n => n))].sort();
                    setDaftarSekolah(uniqueSekolah);
                })
                .catch(() => setDaftarSekolah([]))
                .finally(() => setLoadingSekolah(false));
        }
    }, [view, isEditMode, userArea]);

    /* ---------- FETCH KANTIN DARI survei_data (FILTER BY AREA + SEKOLAH) ---------- */
    useEffect(() => {
        if (isEditMode) return;
        if (!formData.namaSekolah || view !== 'form') { setDaftarKantin([]); return; }
        setLoadingKantin(true);
        get(ref(db, 'survei_data'))
            .then((snap) => {
                const data = snap.val();
                if (!data) { setDaftarKantin([]); return; }
                const list = Object.values(data);
                const filtered = list.filter(s => {
                    const sArea = String(s.area || s.region || s.kota || '').toUpperCase().trim();
                    const sSekolah = String(s.namaSekolah || '').trim();
                    const areaMatch = !userArea || sArea === userArea.toUpperCase();
                    const sekolahMatch = sSekolah === formData.namaSekolah.trim();
                    return areaMatch && sekolahMatch;
                });
                const uniqueKantin = [...new Set(filtered.map(s => String(s.namaKantin || s.kantinName || s.kantin || '').trim()).filter(n => n))].sort();
                setDaftarKantin(uniqueKantin);
            })
            .catch(() => setDaftarKantin([]))
            .finally(() => setLoadingKantin(false));
    }, [formData.namaSekolah, view, isEditMode, userArea]);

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
    const onEdit = (po) => { setEditingId(po.id); setFormData({ ...po, tanggal: toDMY(po.tanggal) || toDMY(new Date()) }); setView('form'); setMessage({ type: '', text: '' }); };
    const onNew = () => { setEditingId(null); setFormData(getInitialFormData(user)); setView('form'); setMessage({ type: '', text: '' }); };

    /* ---------- VALIDASI MANDATORY ---------- */
    const validateForm = () => {
        const errors = [];
        if (!formData.userid) errors.push('User ID wajib dipilih');
        if (!formData.namaSekolah) errors.push('Nama Sekolah wajib diisi');
        if (!formData.namaKantin) errors.push('Nama Kantin wajib diisi');
        if (!formData.nomorPO) errors.push('Nomor PO wajib diisi');
        if (!formData.fotoSuratPO) errors.push('Foto Surat PO wajib diupload');
        if (!formData.estimasiPengiriman) errors.push('Estimasi Pengiriman wajib diisi');
        return errors;
    };

    const onSubmit = async (e) => {
        e.preventDefault(); setLoadingSubmit(true); setMessage({ type: '', text: '' });

        const errors = validateForm();
        if (errors.length > 0) {
            setMessage({ type: 'error', text: errors.join('. ') + '.' });
            setLoadingSubmit(false);
            return;
        }

        try {
            const totals = calculateAllTotals(formData);
            const dataToSave = { ...formData, ...totals, tanggal: toDMY(formData.tanggal) };
            if (isEditMode) await set(ref(db, `po_data/${editingId}`), dataToSave);
            else await set(push(ref(db, 'po_data')), dataToSave);
            setMessage({ type: 'success', text: isEditMode ? 'PO berhasil diupdate!' : 'PO baru berhasil disimpan!' });
            setTimeout(() => { setView('list'); setEditingId(null); setFormData(getInitialFormData(user)); }, 1200);
        } catch (err) { setMessage({ type: 'error', text: 'Gagal: ' + err.message }); }
        finally { setLoadingSubmit(false); }
    };

    /* ---------- UPLOAD WIDGET ---------- */
    const Upload = ({ field, label, mandatory = false }) => (
        <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75, textAlign: 'center' }}>
                {label} {mandatory && <span style={{ color: RED }}>*</span>}
            </Typography>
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
        return (
            <Box>
                <Box sx={{ mb: 2 }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.5 }}>Riwayat PO - Area {userArea || '-'}</Typography>
                    <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Kelola Purchase Order area Anda</Typography>
                </Box>
                {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}
                <Card sx={{ ...cardStyle, mb: 2 }}>
                    <CardContent sx={{ p: 1.5 }}>
                        <TextField fullWidth size="small" placeholder="Cari sekolah, kantin, nomor PO, atau personil..." value={search} onChange={(e) => setSearch(e.target.value)}
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: 12 }, '& .MuiInputLabel-root': { fontSize: 11 } }}
                            InputProps={{ startAdornment: <SearchIcon sx={{ color: '#8B95A5', fontSize: 18, mr: 0.5 }} /> }} />
                    </CardContent>
                </Card>
                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <Button variant="contained" startIcon={<EditIcon sx={{ fontSize: 16 }} />} onClick={onNew} fullWidth sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 600, fontSize: 13, py: 1.2, boxShadow: '0 4px 12px rgba(0,84,166,0.2)' }}>+ Buat PO Baru</Button>
                </Box>
                {loadingList ? (<Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} sx={{ color: BLUE }} /></Box>)
                    : filteredPOs.length === 0 ? (<Card sx={cardStyle}><CardContent sx={{ p: 4, textAlign: 'center' }}><Typography sx={{ fontSize: 13, color: '#8B95A5' }}>{search ? 'Tidak ada PO yang cocok dengan pencarian.' : `Belum ada riwayat PO di area ${userArea}.`}</Typography></CardContent></Card>)
                    : filteredPOs.map((po) => (
                            <Card key={po.id} sx={{ ...cardStyle, cursor: 'pointer', borderLeft: '4px solid #0054A6', transition: 'all 0.2s', '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' } }} onClick={() => onEdit(po)}>
                                <CardContent sx={{ p: 1.5 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, lineHeight: 1.3, mb: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{po.nomorPO || '-'}</Typography>
                                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>{po.namaSekolah || '-'}</Typography>
                                            <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>{po.namaKantin || '-'} • {toDMY(po.tanggal)}</Typography>
                                            <Typography sx={{ fontSize: 10, color: '#10B981', mt: 0.25, fontWeight: 600 }}>Total Qty: {po.totalQty || 0}</Typography>
                                        </Box>
                                        <Box sx={{ ml: 1, flexShrink: 0 }}><IconButton sx={{ color: BLUE, bgcolor: BLUE_SOFT, width: 36, height: 36 }}><EditIcon sx={{ fontSize: 18 }} /></IconButton></Box>
                                    </Box>
                                </CardContent>
                            </Card>
                        ))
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
    const totals = calculateAllTotals(formData);
    return (
        <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <IconButton onClick={() => { setView('list'); setEditingId(null); setFormData(getInitialFormData(user)); }} sx={{ color: '#6B7280', bgcolor: 'white', border: '1px solid #E8ECF1', width: 36, height: 36, mr: 1.5, '&:hover': { bgcolor: '#F9FAFB' } }}><ChevronLeftIcon sx={{ fontSize: 20 }} /></IconButton>
                <Box sx={{ flexGrow: 1 }}>
                    <Typography sx={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', lineHeight: 1.2 }}>{isEditMode ? 'Edit PO' : 'Buat PO Baru'}</Typography>
                    <Typography sx={{ fontSize: 11, color: '#8B95A5', mt: 0.25 }}>{isEditMode ? 'Hanya bisa ubah foto' : 'Isi data PO dengan lengkap'}</Typography>
                </Box>
            </Box>
            {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}
            <form onSubmit={onSubmit}>
                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: BLUE }} /> 1. Info Transaksi</Typography>
                    <Grid container spacing={1.5}>
                        <Grid size={12}><TextField label="Tanggal" value={formData.tanggal} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={6}><TextField label="Bulan" value={formData.bulan} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={6}><TextField label="Tahun" value={formData.tahun} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={12}><Divider sx={{ my: 1 }} /></Grid>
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

                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: GREEN }} /> 2. Pilih Sekolah & Kantin *</Typography>
                    {isEditMode ? (<>
                        <TextField label="Nama Sekolah" value={formData.namaSekolah} disabled size="small" fullWidth sx={tfDisabled} />
                        <TextField label="Nama Kantin" value={formData.namaKantin} disabled size="small" fullWidth sx={tfDisabled} />
                    </>) : (<>
                        <AutocompleteField label="Nama Sekolah" value={formData.namaSekolah} options={daftarSekolah} loading={loadingSekolah} onChange={(v) => setFormData(p => ({ ...p, namaSekolah: v || '', namaKantin: '' }))} placeholder={daftarSekolah.length === 0 && !loadingSekolah ? 'Tidak ada sekolah di area Anda' : 'Cari sekolah...'} />
                        <AutocompleteField label="Nama Kantin" value={formData.namaKantin} options={daftarKantin} loading={loadingKantin} disabled={!formData.namaSekolah} placeholder={formData.namaSekolah ? (daftarKantin.length === 0 && !loadingKantin ? 'Tidak ada kantin di area ini' : 'Cari kantin...') : 'Pilih sekolah dulu'} onChange={(v) => setFormData(p => ({ ...p, namaKantin: v || '' }))} />
                    </>)}
                </CardContent></Card>

                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ORANGE }} /> 3. Info Purchase Order *</Typography>
                    <TextField label="Nomor PO (Otomatis)" value={formData.nomorPO} disabled size="small" fullWidth sx={tfDisabled} helperText="Urut/PO/Userid/Sekolah/Kantin/Bulan/Tahun" FormHelperTextProps={{ sx: { fontSize: 10, color: '#8B95A5' } }} />
                    <TextField label="Tanggal Pembuatan PO" value={formData.tanggalPembuatanPO} disabled size="small" fullWidth sx={tfDisabled} helperText={isEditMode ? 'Tidak dapat diubah' : 'Otomatis = hari ini'} FormHelperTextProps={{ sx: { fontSize: 10, color: '#8B95A5' } }} />
                </CardContent></Card>

                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#8B5CF6' }} /> 4. Produk Indomilk</Typography>
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6B7280', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>UHT</Typography>
                    <TextField label="Cokelat" name="uhtCokelat" value={formData.uhtCokelat} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Cokelat Less Sugar" name="uhtCokelatLess" value={formData.uhtCokelatLess} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Stroberi" name="uhtStroberi" value={formData.uhtStroberi} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Vanila" name="uhtVanila" value={formData.uhtVanila} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Full Cream" name="uhtFullCream" value={formData.uhtFullCream} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <Chip label={`Total UHT: ${totals.totalUHT}`} size="small" variant="outlined" sx={{ mb: 1.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />
                    <Divider sx={{ my: 1.5 }} />
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6B7280', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>Botol Cair</Typography>
                    <TextField label="Stroberi" name="botolStroberi" value={formData.botolStroberi} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Cokelat" name="botolCokelat" value={formData.botolCokelat} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Melon" name="botolMelon" value={formData.botolMelon} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <Chip label={`Total Botol: ${totals.totalBotolCair}`} size="small" variant="outlined" sx={{ mb: 1.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />
                    <Divider sx={{ my: 1.5 }} />
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6B7280', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>Yogurt</Typography>
                    <TextField label="Original" name="yogurtOriginal" value={formData.yogurtOriginal} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Blueberry" name="yogurtBlueberry" value={formData.yogurtBlueberry} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <TextField label="Strawberry" name="yogurtStrawberry" value={formData.yogurtStrawberry} onChange={handleNumber} size="small" fullWidth type="tel" disabled={isEditMode} sx={isEditMode ? tfDisabled : tfNormal} />
                    <Chip label={`Total Yogurt: ${totals.totalYogurt}`} size="small" variant="outlined" sx={{ mb: 1.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />
                    <Box sx={{ mt: 1.5, p: 1.5, bgcolor: BLUE_SOFT, borderRadius: 2, textAlign: 'center' }}>
                        <Typography sx={{ fontSize: 10, color: '#7a8a9a', letterSpacing: 0.5, fontWeight: 600 }}>TOTAL QTY</Typography>
                        <Typography sx={{ fontSize: 22, fontWeight: 800, color: BLUE, lineHeight: 1.1, mt: 0.5 }}>{totals.totalQty}</Typography>
                    </Box>
                </CardContent></Card>

                {/* ✅ SECTION 5: FOTO SURAT PO & ESTIMASI (WAJIB) */}
                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#EC4899' }} /> 5. Foto Surat PO & Estimasi <span style={{ color: RED }}>*</span></Typography>
                    <Upload field="fotoSuratPO" label="Foto Surat PO" mandatory={true} />
                    <TextField
                        label="Estimasi Pengiriman *"
                        name="estimasiPengiriman"
                        type="date"
                        value={formData.estimasiPengiriman}
                        onChange={handleChange}
                        size="small"
                        fullWidth
                        InputLabelProps={{ shrink: true }}
                        disabled={isEditMode}
                        required
                        sx={isEditMode ? tfDisabled : tfNormal}
                    />
                </CardContent></Card>

                <Button type="submit" variant="contained" fullWidth disabled={loadingSubmit} sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 700, fontSize: 14, py: 1.5, boxShadow: '0 4px 16px rgba(0,84,166,0.25)', mb: 2 }}>
                    {loadingSubmit ? <CircularProgress size={20} color="inherit" /> : null}
                    {loadingSubmit ? 'Menyimpan...' : (isEditMode ? 'Update PO' : 'Simpan PO Baru')}
                </Button>
            </form>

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
