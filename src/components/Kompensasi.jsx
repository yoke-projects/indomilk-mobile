// src/components/Kompensasi.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, Chip, IconButton, Dialog, DialogContent,
    DialogTitle, Button, FormControlLabel, Checkbox, Divider,
    ToggleButton, ToggleButtonGroup,
    Select, MenuItem, InputLabel, FormControl
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingIcon from '@mui/icons-material/Pending';
import SearchIcon from '@mui/icons-material/Search';
import FilterListIcon from '@mui/icons-material/FilterList';
import SaveIcon from '@mui/icons-material/Save';
import HistoryIcon from '@mui/icons-material/History';
import PersonIcon from '@mui/icons-material/Person';
import { db } from '../firebase';
import { ref, query, orderByChild, equalTo, get, set, onValue } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { uploadToCloudinary } from '../utils/cloudinary';

/* ================= HELPER TANGGAL (ROBUST) ================= */
const pad = (n) => String(n).padStart(2, '0');
const parseTanggal = (str) => {
    if (!str) return null;
    if (str instanceof Date) return isNaN(str) ? null : str;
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
    if (typeof str === 'number' || /^\d{5}(\.\d+)?$/.test(s)) {
        const serial = Number(str);
        if (serial >= 30000 && serial < 60000) {
            const ms = Math.round((serial - 25569) * 86400 * 1000);
            const d = new Date(ms);
            return isNaN(d) ? null : d;
        }
    }
    const d = new Date(s);
    return isNaN(d) ? null : d;
};
const toDMY = (v) => {
    if (!v) return '-';
    if (typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v)) return v;
    const d = parseTanggal(v);
    if (d) return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    return String(v);
};
const isTodayOrBefore = (v) => {
    const d = parseTanggal(v);
    if (!d) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    return d <= today;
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

/* ================= HELPER: GROUP PO UNIK ================= */
const groupPOUnik = (poKirimList) => {
    const map = {};
    poKirimList.forEach(p => {
        const key = (p.nomorPO || '').trim().toLowerCase();
        if (!key) return;
        if (!map[key]) {
            map[key] = {
                nomorPO: p.nomorPO,
                namaSekolah: p.namaSekolah,
                namaKantin: p.namaKantin,
                tanggal: p.tanggal,
                tanggalPODatang: p.tanggalPODatang,
                area: p.area,
                latestRecord: p,
                allRecords: [p],
                totalQtyTerkirim: Number(p.totalQty) || 0,
                kompensasiDiberikan: p.kompensasiDiberikan === true,
                jenisKompensasi: p.jenisKompensasi || '',
                jumlahKompensasi: p.jumlahKompensasi || 0,
                fotoKompensasi: p.fotoKompensasi || '',
                catatanKompensasi: p.catatanKompensasi || '',
                kompensasiRecordId: p.kompensasiDiberikan ? p.id : null,
            };
        } else {
            const existing = map[key];
            existing.allRecords.push(p);
            existing.totalQtyTerkirim += Number(p.totalQty) || 0;
            const existingTs = new Date(existing.latestRecord.timestamp || 0);
            const newTs = new Date(p.timestamp || 0);
            if (newTs > existingTs) existing.latestRecord = p;
            if (p.kompensasiDiberikan === true) {
                existing.kompensasiDiberikan = true;
                existing.jenisKompensasi = p.jenisKompensasi || existing.jenisKompensasi;
                existing.jumlahKompensasi = p.jumlahKompensasi || existing.jumlahKompensasi;
                existing.fotoKompensasi = p.fotoKompensasi || existing.fotoKompensasi;
                existing.catatanKompensasi = p.catatanKompensasi || existing.catatanKompensasi;
                existing.kompensasiRecordId = p.id;
            }
        }
    });
    return Object.values(map).sort((a, b) => {
        const da = new Date(a.latestRecord.timestamp || 0);
        const db2 = new Date(b.latestRecord.timestamp || 0);
        return db2 - da;
    });
};

/* ================= KOMPONEN UTAMA ================= */
export default function Kompensasi() {
    const { user } = useAuth();
    const [poKirimList, setPoKirimList] = useState([]);
    const [daftarUser, setDaftarUser] = useState([]);
    const [loadingUser, setLoadingUser] = useState(false);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [selectedPO, setSelectedPO] = useState(null);
    const [previewImage, setPreviewImage] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [kompensasiDiberikan, setKompensasiDiberikan] = useState(false);
    const [userId, setUserId] = useState('');
    const [namaPersonil, setNamaPersonil] = useState('');
    const [role, setRole] = useState('');
    const [area, setArea] = useState('');
    const [jenisKompensasi, setJenisKompensasi] = useState('');
    const [jumlahKompensasi, setJumlahKompensasi] = useState('');
    const [fotoKompensasi, setFotoKompensasi] = useState('');
    const [catatanKompensasi, setCatatanKompensasi] = useState('');

    /* ---------- FETCH DAFTAR USER UNTUK DROPDOWN ---------- */
    useEffect(() => {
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
    }, [user]);

    /* ---------- AUTO-FILL SAAT USER ID DIPILIH ---------- */
    const handleUserIdChange = (e) => {
        const uid = e.target.value;
        const u = daftarUser.find(x => x.uid === uid);
        if (u) {
            setUserId(u.userid || u.uid);
            setNamaPersonil(u.nama || u.namaPersonil || '');
            setRole(u.role || '');
            setArea(u.area || '');
        } else {
            setUserId('');
            setNamaPersonil('');
            setRole('');
            setArea('');
        }
    };

    /* ---------- FETCH PO_KIRIM_DATA (FILTER BY AREA) ---------- */
    const fetchPOKirim = async () => {
        setLoading(true);
        try {
            const userArea = user?.area;
            if (!userArea) { setPoKirimList([]); setLoading(false); return; }
            const snap = await get(query(ref(db, 'po_kirim_data'), orderByChild('area'), equalTo(userArea)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            setPoKirimList(list);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };
    useEffect(() => { fetchPOKirim(); }, [user?.area]);

    /* ---------- GROUP PO UNIK ---------- */
    const poUnikList = useMemo(() => groupPOUnik(poKirimList), [poKirimList]);

    /* ---------- FILTERED LIST ---------- */
    const filteredPOs = useMemo(() => {
        return poUnikList
            .filter(p => isTodayOrBefore(p.latestRecord.tanggalPODatang))
            .filter(p => {
                if (!search.trim()) return true;
                const q = search.toLowerCase().trim();
                return (p.namaSekolah || '').toLowerCase().includes(q) ||
                    (p.namaKantin || '').toLowerCase().includes(q) ||
                    (p.nomorPO || '').toLowerCase().includes(q);
            })
            .filter(p => {
                if (statusFilter === 'all') return true;
                if (statusFilter === 'sudah') return p.kompensasiDiberikan === true;
                if (statusFilter === 'belum') return p.kompensasiDiberikan !== true;
                return true;
            });
    }, [poUnikList, search, statusFilter]);

    /* ---------- STATS ---------- */
    const stats = useMemo(() => {
        const eligible = poUnikList.filter(p => isTodayOrBefore(p.latestRecord.tanggalPODatang));
        return {
            total: eligible.length,
            sudah: eligible.filter(p => p.kompensasiDiberikan === true).length,
            belum: eligible.filter(p => p.kompensasiDiberikan !== true).length,
        };
    }, [poUnikList]);

    /* ---------- OPEN DETAIL ---------- */
    const openDetail = (po) => {
        setSelectedPO(po);
        setKompensasiDiberikan(po.kompensasiDiberikan === true);
        setJenisKompensasi(po.jenisKompensasi || '');
        setJumlahKompensasi(po.jumlahKompensasi ? String(po.jumlahKompensasi) : '');
        setFotoKompensasi(po.fotoKompensasi || '');
        setCatatanKompensasi(po.catatanKompensasi || '');
        setMessage({ type: '', text: '' });
    };
    const closeDetail = () => { setSelectedPO(null); };

    /* ---------- UPLOAD FOTO ---------- */
    const handleUploadFoto = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        if (!f.type.startsWith('image/')) return setMessage({ type: 'error', text: 'File harus gambar.' });
        if (f.size > 10 * 1024 * 1024) return setMessage({ type: 'error', text: 'Maksimal 10MB.' });
        setUploading(true);
        try {
            const compressed = await compressImage(f, 800, 0.6);
            const url = await uploadToCloudinary(compressed);
            setFotoKompensasi(url);
            setMessage({ type: 'success', text: 'Foto berhasil diupload!' });
        } catch (err) { setMessage({ type: 'error', text: 'Upload gagal: ' + err.message }); }
        finally { setUploading(false); }
    };

    /* ---------- SIMPAN KOMPENSASI ---------- */
    const handleSave = async () => {
        if (!selectedPO) return;
        if (!userId) {
            setMessage({ type: 'error', text: 'User ID wajib dipilih.' });
            return;
        }
        setSaving(true); setMessage({ type: '', text: '' });
        try {
            const updateData = {
                kompensasiDiberikan,
                userId,
                namaPersonil,
                role,
                area,
                jenisKompensasi,
                jumlahKompensasi: jumlahKompensasi ? Number(jumlahKompensasi) : 0,
                fotoKompensasi,
                catatanKompensasi,
            };
            const promises = selectedPO.allRecords.map(rec =>
                set(ref(db, `po_kirim_data/${rec.id}`), { ...rec, ...updateData })
            );
            await Promise.all(promises);
            setMessage({ type: 'success', text: 'Kompensasi berhasil disimpan!' });
            await fetchPOKirim();
            setTimeout(() => { closeDetail(); }, 1000);
        } catch (err) { setMessage({ type: 'error', text: 'Gagal menyimpan: ' + err.message }); }
        finally { setSaving(false); }
    };

    /* ---------- UPLOAD WIDGET ---------- */
    const UploadFoto = () => (
        <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75 }}>Foto Kompensasi</Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    📷 Kamera
                    <input type="file" hidden accept="image/*" capture="environment" onChange={handleUploadFoto} />
                </label>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    🖼️ Galeri
                    <input type="file" hidden accept="image/*" onChange={handleUploadFoto} />
                </label>
            </Box>
            {uploading && (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                    <CircularProgress size={14} sx={{ color: BLUE }} />
                    <Typography sx={{ fontSize: 10, color: BLUE }}>Upload...</Typography>
                </Box>
            )}
            {fotoKompensasi && (
                <Box sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', maxWidth: 200, mx: 'auto', border: '1px solid #E8ECF1', cursor: 'pointer' }} onClick={() => setPreviewImage(fotoKompensasi)}>
                    <img src={fotoKompensasi} alt="Foto Kompensasi" style={{ width: '100%', maxHeight: 120, objectFit: 'cover', display: 'block' }} />
                    <Box sx={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 0.5 }}>
                        <Box sx={{ background: 'rgba(0,84,166,0.9)', color: '#fff', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.3 }}>
                            <ZoomInIcon sx={{ fontSize: 12 }} /> Lihat
                        </Box>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setFotoKompensasi(''); }} style={{ background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>Hapus</button>
                    </Box>
                </Box>
            )}
        </Box>
    );

    /* ================= TAMPILAN UTAMA ================= */
    return (
        <Box>
            <Box sx={{ mb: 2 }}>
                <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.5 }}>Kompensasi - Area {user?.area || '-'}</Typography>
                <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Kelola kompensasi PO yang sudah dikirim di area Anda</Typography>
            </Box>

            {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}

            {/* Stats */}
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                <Card sx={{ flex: 1, borderRadius: 2, border: '1px solid #E8ECF1', p: 1.5, textAlign: 'center' }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: BLUE }}>{stats.total}</Typography>
                    <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>PO Unik</Typography>
                </Card>
                <Card sx={{ flex: 1, borderRadius: 2, border: '1px solid #D1FAE5', p: 1.5, textAlign: 'center', bgcolor: '#F0FDF4' }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: GREEN }}>{stats.sudah}</Typography>
                    <Typography sx={{ fontSize: 10, color: '#065F46' }}>Sudah</Typography>
                </Card>
                <Card sx={{ flex: 1, borderRadius: 2, border: '1px solid #FEF3C7', p: 1.5, textAlign: 'center', bgcolor: '#FFFBEB' }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: ORANGE }}>{stats.belum}</Typography>
                    <Typography sx={{ fontSize: 10, color: '#92400E' }}>Belum</Typography>
                </Card>
            </Box>

            {/* Filter Status */}
            <Card sx={{ ...cardStyle, mb: 2 }}>
                <CardContent sx={{ p: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                        <FilterListIcon sx={{ fontSize: 16, color: '#8B95A5' }} />
                        <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280' }}>Filter Status</Typography>
                    </Box>
                    <ToggleButtonGroup value={statusFilter} exclusive onChange={(e, val) => val && setStatusFilter(val)} size="small" fullWidth
                        sx={{ '& .MuiToggleButton-root': { border: '1px solid #E8ECF1', textTransform: 'none', fontSize: 11, px: 1.5, borderRadius: 2, '&.Mui-selected': { bgcolor: BLUE_SOFT, color: BLUE, fontWeight: 600 } } }}>
                        <ToggleButton value="all"><Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><FilterListIcon sx={{ fontSize: 14 }} /> Semua ({stats.total})</Box></ToggleButton>
                        <ToggleButton value="sudah"><Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><CheckCircleIcon sx={{ fontSize: 14, color: GREEN }} /> Sudah ({stats.sudah})</Box></ToggleButton>
                        <ToggleButton value="belum"><Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><PendingIcon sx={{ fontSize: 14, color: ORANGE }} /> Belum ({stats.belum})</Box></ToggleButton>
                    </ToggleButtonGroup>
                </CardContent>
            </Card>

            {/* Search */}
            <Card sx={{ ...cardStyle, mb: 2 }}>
                <CardContent sx={{ p: 1.5 }}>
                    <TextField fullWidth size="small" placeholder="Cari sekolah, kantin, atau nomor PO..." value={search} onChange={(e) => setSearch(e.target.value)}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: 12 }, '& .MuiInputLabel-root': { fontSize: 11 } }}
                        InputProps={{ startAdornment: <SearchIcon sx={{ color: '#8B95A5', fontSize: 18, mr: 0.5 }} /> }} />
                </CardContent>
            </Card>

            {/* Info Note */}
            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2, border: '1px solid #BFDBFE' }}>
                <Typography sx={{ fontSize: 10, color: '#1E40AF', lineHeight: 1.5 }}>
                    ℹ️ Menampilkan <strong>PO unik</strong> dari area {user?.area} dengan <strong>Tanggal PO Datang ≤ hari ini</strong> ({toDMY(new Date())}). 1 PO bisa punya banyak kiriman (akumulasi).
                </Typography>
            </Box>

            {/* List */}
            {loading ? (<Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} sx={{ color: BLUE }} /></Box>)
                : filteredPOs.length === 0 ? (<Card sx={cardStyle}><CardContent sx={{ p: 4, textAlign: 'center' }}><Typography sx={{ fontSize: 13, color: '#8B95A5' }}>{search || statusFilter !== 'all' ? 'Tidak ada PO yang cocok dengan filter.' : 'Belum ada PO yang barangnya sudah datang di area Anda.'}</Typography></CardContent></Card>)
                : filteredPOs.map((po) => {
                        const isSudah = po.kompensasiDiberikan === true;
                        return (
                            <Card key={po.nomorPO} sx={{ ...cardStyle, cursor: 'pointer', borderLeft: `4px solid ${isSudah ? GREEN : ORANGE}`, transition: 'all 0.2s', '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' } }} onClick={() => openDetail(po)}>
                                <CardContent sx={{ p: 1.5 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, lineHeight: 1.3, mb: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{po.nomorPO || '-'}</Typography>
                                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>{po.namaSekolah || '-'}</Typography>
                                            <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>{po.namaKantin || '-'} • {toDMY(po.latestRecord.tanggal)}</Typography>
                                            <Typography sx={{ fontSize: 10, color: GREEN, mt: 0.25, fontWeight: 600 }}>📦 Datang: {toDMY(po.latestRecord.tanggalPODatang) || '-'}</Typography>
                                            {po.allRecords.length > 1 && (
                                                <Typography sx={{ fontSize: 10, color: '#6B7280', mt: 0.25 }}>
                                                    📋 {po.allRecords.length}x kiriman • Total Qty: {po.totalQtyTerkirim}
                                                </Typography>
                                            )}
                                        </Box>
                                        <Box sx={{ ml: 1, flexShrink: 0 }}>
                                            <Chip icon={isSudah ? <CheckCircleIcon sx={{ fontSize: 14 }} /> : <PendingIcon sx={{ fontSize: 14 }} />}
                                                label={isSudah ? 'Sudah' : 'Belum'} size="small"
                                                sx={{ fontSize: 10, height: 22, borderRadius: 2, bgcolor: isSudah ? '#D1FAE5' : '#FEF3C7', color: isSudah ? '#065F46' : '#92400E', fontWeight: 600 }} />
                                        </Box>
                                    </Box>
                                </CardContent>
                            </Card>
                        );
                    })
            }

            {/* DIALOG KOMPENSASI */}
            <Dialog open={!!selectedPO} onClose={closeDetail} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ bgcolor: BLUE, color: 'white', fontWeight: 700, fontSize: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 700 }}>Detail Kompensasi</Typography>
                    <IconButton size="small" onClick={closeDetail} sx={{ color: 'white' }}><CloseIcon sx={{ fontSize: 20 }} /></IconButton>
                </DialogTitle>
                <DialogContent sx={{ p: 2.5 }}>
                    {selectedPO && (
                        <>
                            {/* Info PO */}
                            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#F9FAFB', borderRadius: 2 }}>
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, mb: 0.5 }}>{selectedPO.nomorPO || '-'}</Typography>
                                <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>{selectedPO.namaSekolah || '-'}</Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>{selectedPO.namaKantin || '-'} • {toDMY(selectedPO.latestRecord.tanggal)}</Typography>
                                <Typography sx={{ fontSize: 10, color: GREEN, mt: 0.25, fontWeight: 600 }}>📦 Tanggal PO Datang: {toDMY(selectedPO.latestRecord.tanggalPODatang) || '-'}</Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>Total Qty Terkirim: {selectedPO.totalQtyTerkirim}</Typography>
                                {selectedPO.allRecords.length > 1 && (
                                    <Typography sx={{ fontSize: 10, color: '#6B7280', mt: 0.25 }}>📋 {selectedPO.allRecords.length}x kiriman</Typography>
                                )}
                            </Box>

                            {/* History Kiriman */}
                            {selectedPO.allRecords.length > 1 && (
                                <Box sx={{ mb: 2, p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2, border: '1px solid #BFDBFE' }}>
                                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#1E40AF', mb: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <HistoryIcon sx={{ fontSize: 14 }} /> History Kiriman ({selectedPO.allRecords.length}x)
                                    </Typography>
                                    {selectedPO.allRecords.map((rec, idx) => (
                                        <Box key={rec.id} sx={{ mb: 0.75, p: 0.75, bgcolor: 'white', borderRadius: 1.5, border: '1px solid #E8ECF1' }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Typography sx={{ fontSize: 10, fontWeight: 600, color: BLUE }}>Kiriman #{idx + 1}</Typography>
                                                <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>{toDMY(rec.tanggalPODatang)}</Typography>
                                            </Box>
                                            <Typography sx={{ fontSize: 10, color: '#6B7280', mt: 0.25 }}>
                                                Qty: {rec.totalQty || 0} • Nominal: Rp {(rec.nominalInvoice || 0).toLocaleString('id-ID')}
                                            </Typography>
                                            {rec.personilKirimPO && (
                                                <Typography sx={{ fontSize: 10, color: '#6B7280' }}>Personil: {rec.personilKirimPO}</Typography>
                                            )}
                                        </Box>
                                    ))}
                                </Box>
                            )}

                            <Divider sx={{ my: 1.5 }} />

                            {/* ✅ DROPDOWN USER ID (WAJIB) */}
                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1A1A1A', mb: 1 }}>👤 Personil Kompensasi *</Typography>
                            <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                                <InputLabel sx={{ fontSize: 11 }}>User ID *</InputLabel>
                                <Select
                                    value={userId || ''}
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

                            {/* ✅ AUTO-FILL (DISABLED) */}
                            <TextField label="Nama Personil" value={namaPersonil} disabled size="small" fullWidth sx={tfStyle} placeholder={userId ? '' : 'Pilih User ID dulu'} />
                            <TextField label="Role" value={role} disabled size="small" fullWidth sx={tfStyle} placeholder={userId ? '' : 'Pilih User ID dulu'} />
                            <TextField label="Area" value={area} disabled size="small" fullWidth sx={tfStyle} placeholder={userId ? '' : 'Pilih User ID dulu'} />

                            <Divider sx={{ my: 1.5 }} />

                            {/* CHECKBOX KOMPENSASI */}
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={kompensasiDiberikan}
                                        onChange={(e) => setKompensasiDiberikan(e.target.checked)}
                                        sx={{ color: '#D1D5DB', '&.Mui-checked': { color: GREEN } }}
                                    />
                                }
                                label={
                                    <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#1A1A1A' }}>
                                        Kompensasi Sudah Diberikan
                                    </Typography>
                                }
                                sx={{ mb: 1.5, width: '100%' }}
                            />

                            {/* FIELD KOMPENSASI */}
                            <Box sx={{
                                opacity: kompensasiDiberikan ? 1 : 0.5,
                                pointerEvents: kompensasiDiberikan ? 'auto' : 'none',
                                transition: 'all 0.2s ease',
                            }}>
                                <TextField
                                    label="Jenis Kompensasi"
                                    value={jenisKompensasi}
                                    onChange={(e) => setJenisKompensasi(e.target.value)}
                                    size="small"
                                    fullWidth
                                    placeholder="Contoh: Uang tunai, Voucher, Produk..."
                                    disabled={!kompensasiDiberikan}
                                    sx={{ ...tfStyle, '& .MuiInputBase-root': { bgcolor: !kompensasiDiberikan ? '#F9FAFB' : 'white' } }}
                                />
                                <TextField
                                    label="Jumlah Kompensasi"
                                    value={jumlahKompensasi}
                                    onChange={(e) => setJumlahKompensasi(e.target.value.replace(/\D/g, ''))}
                                    size="small"
                                    fullWidth
                                    type="tel"
                                    placeholder="0"
                                    disabled={!kompensasiDiberikan}
                                    sx={{ ...tfStyle, '& .MuiInputBase-root': { bgcolor: !kompensasiDiberikan ? '#F9FAFB' : 'white' } }}
                                />
                                <UploadFoto />
                                <TextField
                                    label="Catatan Kompensasi"
                                    value={catatanKompensasi}
                                    onChange={(e) => setCatatanKompensasi(e.target.value)}
                                    size="small"
                                    fullWidth
                                    multiline
                                    rows={3}
                                    placeholder="Tulis catatan jika ada..."
                                    disabled={!kompensasiDiberikan}
                                    sx={{ ...tfStyle, '& .MuiInputBase-root': { bgcolor: !kompensasiDiberikan ? '#F9FAFB' : 'white' } }}
                                />
                            </Box>

                            {/* TOMBOL SIMPAN */}
                            <Button
                                variant="contained"
                                fullWidth
                                onClick={handleSave}
                                disabled={saving || !kompensasiDiberikan || !userId}
                                startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                                sx={{
                                    mt: 1,
                                    bgcolor: (!kompensasiDiberikan || !userId) ? '#9CA3AF' : BLUE,
                                    '&:hover': { bgcolor: (!kompensasiDiberikan || !userId) ? '#9CA3AF' : BLUE_DARK },
                                    borderRadius: 2,
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    fontSize: 13,
                                    py: 1.2,
                                    boxShadow: (kompensasiDiberikan && userId) ? '0 4px 12px rgba(0,84,166,0.2)' : 'none',
                                }}
                            >
                                {saving ? 'Menyimpan...' : (!kompensasiDiberikan ? 'Centang dulu "Kompensasi Sudah Diberikan"' : (!userId ? 'Pilih User ID dulu' : 'Simpan Kompensasi'))}
                            </Button>
                        </>
                    )}
                </DialogContent>
            </Dialog>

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
