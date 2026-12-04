// src/components/InputKompensasi.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, Chip, IconButton, Dialog, DialogContent,
    DialogTitle, Button, FormControlLabel, Checkbox, Divider,
    ToggleButton, ToggleButtonGroup
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingIcon from '@mui/icons-material/Pending';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import SaveIcon from '@mui/icons-material/Save';
import FilterListIcon from '@mui/icons-material/FilterList';
import { db } from '../firebase';
import { ref, query, orderByChild, equalTo, get, set } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { uploadToCloudinary } from '../utils/cloudinary';

/* ================= HELPER ================= */
const pad = (n) => String(n).padStart(2, '0');

const parseTanggal = (v) => {
    if (!v) return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    if (typeof v === 'string') {
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) {
            const [d, m, y] = v.split('/').map(Number);
            return new Date(y, m - 1, d);
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
            const [y, m, d] = v.split('-').map(Number);
            return new Date(y, m - 1, d);
        }
        const num = Number(v);
        if (!isNaN(num) && num >= 30000 && num < 60000) {
            const ms = Math.round((num - 25569) * 86400 * 1000);
            return new Date(ms);
        }
    }
    if (typeof v === 'number' && v >= 30000 && v < 60000) {
        const ms = Math.round((v - 25569) * 86400 * 1000);
        return new Date(ms);
    }
    return null;
};

const toDMY = (v) => {
    if (!v) return '-';
    if (typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v)) return v;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
        const [y,m,d] = v.split('-'); return `${d}/${m}/${y}`;
    }
    const d = parseTanggal(v);
    if (d) return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`;
    return v;
};

const isTodayOrBefore = (v) => {
    const d = parseTanggal(v);
    if (!d) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    return d <= today;
};

/* ================= WARNA ================= */
const BLUE = '#0054A6', BLUE_DARK = '#003d7a', BLUE_SOFT = '#e3f2fd';
const GREEN = '#10B981', ORANGE = '#F59E0B', RED = '#EF4444', BG = '#F5F7FA';

const cardStyle = { borderRadius: 3, border: '1px solid #E8ECF1', boxShadow: '0 2px 12px rgba(0,0,0,0.04)', mb: 1.5 };
const tfStyle = {
    mb: 1.5,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: 'white' },
    '& .MuiInputLabel-root': { fontSize: 11, color: '#8B95A5' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' },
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

/* ================= KOMPONEN UTAMA ================= */
export default function InputKompensasi() {
    const { user } = useAuth();
    const [poList, setPoList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'sudah' | 'belum'
    const [selectedPO, setSelectedPO] = useState(null);
    const [previewImage, setPreviewImage] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const [kompensasiDiberikan, setKompensasiDiberikan] = useState(false);
    const [jenisKompensasi, setJenisKompensasi] = useState('');
    const [jumlahKompensasi, setJumlahKompensasi] = useState('');
    const [fotoKompensasi, setFotoKompensasi] = useState('');
    const [catatanKompensasi, setCatatanKompensasi] = useState('');

    /* ---------- FETCH PO DATA ---------- */
    const fetchPOs = async () => {
        setLoading(true);
        try {
            const uid = user?.uid || user?.userid;
            if (!uid) return;
            const snap = await get(query(ref(db, 'po_data'), orderByChild('userid'), equalTo(uid)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
            setPoList(list);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };
    useEffect(() => { fetchPOs(); }, [user]);

    /* ---------- FILTER: tanggalPODatang <= today + search + status ---------- */
    const filteredPOs = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        return poList
            // ✅ Hanya PO yang tanggalPODatang <= hari ini
            .filter(p => {
                const tglDatang = parseTanggal(p.tanggalPODatang);
                if (!tglDatang) return false; // skip jika tidak ada tanggal datang
                tglDatang.setHours(0, 0, 0, 0);
                return tglDatang <= today;
            })
            // ✅ Filter search
            .filter(p => {
                if (!search.trim()) return true;
                const q = search.toLowerCase().trim();
                return (
                    (p.namaSekolah || '').toLowerCase().includes(q) ||
                    (p.namaKantin || '').toLowerCase().includes(q) ||
                    (p.nomorPO || '').toLowerCase().includes(q)
                );
            })
            // ✅ Filter status kompensasi
            .filter(p => {
                if (statusFilter === 'all') return true;
                if (statusFilter === 'sudah') return p.kompensasiDiberikan === true;
                if (statusFilter === 'belum') return p.kompensasiDiberikan !== true;
                return true;
            });
    }, [poList, search, statusFilter]);

    /* ---------- STATS ---------- */
    const stats = useMemo(() => {
        const total = poList.length;
        const sudah = poList.filter(p => p.kompensasiDiberikan === true).length;
        const belum = total - sudah;
        const eligible = filteredPOs.length; // PO yang tanggalPODatang <= today
        return { total, sudah, belum, eligible };
    }, [poList, filteredPOs]);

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
        setSaving(true);
        setMessage({ type: '', text: '' });
        try {
            const updateData = {
                kompensasiDiberikan,
                jenisKompensasi,
                jumlahKompensasi: jumlahKompensasi ? Number(jumlahKompensasi) : 0,
                fotoKompensasi,
                catatanKompensasi,
            };
            await set(ref(db, `po_data/${selectedPO.id}`), { ...selectedPO, ...updateData });
            setMessage({ type: 'success', text: 'Kompensasi berhasil disimpan!' });
            await fetchPOs();
            setTimeout(() => { closeDetail(); }, 1000);
        } catch (err) { setMessage({ type: 'error', text: 'Gagal menyimpan: ' + err.message }); }
        finally { setSaving(false); }
    };

    /* ---------- UPLOAD WIDGET ---------- */
    const UploadFoto = () => (
        <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75 }}>Foto Kompensasi</Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <label style={{
                    flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE,
                    borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600,
                    cursor: 'pointer', display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', gap: 4,
                }}>
                    📷 Kamera
                    <input type="file" hidden accept="image/*" capture="environment" onChange={handleUploadFoto} />
                </label>
                <label style={{
                    flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE,
                    borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600,
                    cursor: 'pointer', display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', gap: 4,
                }}>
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
                <Box sx={{
                    position: 'relative', borderRadius: 2, overflow: 'hidden',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.08)', maxWidth: 200,
                    mx: 'auto', border: '1px solid #E8ECF1', cursor: 'pointer',
                }} onClick={() => setPreviewImage(fotoKompensasi)}>
                    <img src={fotoKompensasi} alt="Foto Kompensasi" style={{ width: '100%', maxHeight: 120, objectFit: 'cover', display: 'block' }} />
                    <Box sx={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 0.5 }}>
                        <Box sx={{ background: 'rgba(0,84,166,0.9)', color: '#fff', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.3 }}>
                            <ZoomInIcon sx={{ fontSize: 12 }} /> Lihat
                        </Box>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setFotoKompensasi(''); }}
                            style={{ background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>
                            Hapus
                        </button>
                    </Box>
                </Box>
            )}
        </Box>
    );

    /* ================= TAMPILAN UTAMA ================= */
    return (
        <Box>
            {/* Header */}
            <Box sx={{ mb: 2 }}>
                <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.5 }}>Kompensasi</Typography>
                <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>
                    Kelola kompensasi PO yang barangnya sudah datang
                </Typography>
            </Box>

            {message.text && (
                <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>
                    {message.text}
                </Alert>
            )}

            {/* Stats Cards */}
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                <Card sx={{ flex: 1, borderRadius: 2, border: '1px solid #E8ECF1', p: 1.5, textAlign: 'center' }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: BLUE }}>{stats.eligible}</Typography>
                    <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>PO eligible</Typography>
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
                    <ToggleButtonGroup
                        value={statusFilter}
                        exclusive
                        onChange={(e, val) => val && setStatusFilter(val)}
                        size="small"
                        fullWidth
                        sx={{
                            '& .MuiToggleButton-root': {
                                border: '1px solid #E8ECF1',
                                textTransform: 'none',
                                fontSize: 11,
                                px: 1.5,
                                borderRadius: 2,
                                '&.Mui-selected': {
                                    bgcolor: BLUE_SOFT,
                                    color: BLUE,
                                    fontWeight: 600,
                                },
                            },
                        }}
                    >
                        <ToggleButton value="all">
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <FilterListIcon sx={{ fontSize: 14 }} />
                                Semua ({stats.eligible})
                            </Box>
                        </ToggleButton>
                        <ToggleButton value="sudah">
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <CheckCircleIcon sx={{ fontSize: 14, color: GREEN }} />
                                Sudah ({poList.filter(p => p.kompensasiDiberikan === true && isTodayOrBefore(p.tanggalPODatang)).length})
                            </Box>
                        </ToggleButton>
                        <ToggleButton value="belum">
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <PendingIcon sx={{ fontSize: 14, color: ORANGE }} />
                                Belum ({poList.filter(p => p.kompensasiDiberikan !== true && isTodayOrBefore(p.tanggalPODatang)).length})
                            </Box>
                        </ToggleButton>
                    </ToggleButtonGroup>
                </CardContent>
            </Card>

            {/* Search */}
            <Card sx={{ ...cardStyle, mb: 2 }}>
                <CardContent sx={{ p: 1.5 }}>
                    <TextField
                        fullWidth
                        size="small"
                        placeholder="Cari sekolah, kantin, atau nomor PO..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        sx={{
                            '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: 12 },
                            '& .MuiInputLabel-root': { fontSize: 11 },
                        }}
                        InputProps={{
                            startAdornment: <SearchIcon sx={{ color: '#8B95A5', fontSize: 18, mr: 0.5 }} />,
                        }}
                    />
                </CardContent>
            </Card>

            {/* Info Note */}
            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2, border: '1px solid #BFDBFE' }}>
                <Typography sx={{ fontSize: 10, color: '#1E40AF', lineHeight: 1.5 }}>
                    ℹ️ Hanya menampilkan PO dengan <strong>Tanggal PO Datang ≤ hari ini</strong> ({toDMY(new Date())}).
                    {filteredPOs.length === 0 && poList.length > 0 && ' Tidak ada PO yang eligible saat ini.'}
                </Typography>
            </Box>

            {/* List PO */}
            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                    <CircularProgress size={28} sx={{ color: BLUE }} />
                </Box>
            ) : filteredPOs.length === 0 ? (
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 4, textAlign: 'center' }}>
                        <Typography sx={{ fontSize: 13, color: '#8B95A5' }}>
                            {search || statusFilter !== 'all'
                                ? 'Tidak ada PO yang cocok dengan filter.'
                                : 'Belum ada PO yang barangnya sudah datang.'}
                        </Typography>
                    </CardContent>
                </Card>
            ) : (
                filteredPOs.map((po) => {
                    const isSudah = po.kompensasiDiberikan === true;
                    return (
                        <Card
                            key={po.id}
                            sx={{
                                ...cardStyle,
                                cursor: 'pointer',
                                borderLeft: `4px solid ${isSudah ? GREEN : ORANGE}`,
                                transition: 'all 0.2s',
                                '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' },
                            }}
                            onClick={() => openDetail(po)}
                        >
                            <CardContent sx={{ p: 1.5 }}>
                                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, lineHeight: 1.3, mb: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {po.nomorPO || '-'}
                                        </Typography>
                                        <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>
                                            {po.namaSekolah || '-'}
                                        </Typography>
                                        <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>
                                            {po.namaKantin || '-'} • {toDMY(po.tanggal)}
                                        </Typography>
                                        <Typography sx={{ fontSize: 9, color: '#10B981', mt: 0.25, fontWeight: 600 }}>
                                            📦 Datang: {toDMY(po.tanggalPODatang) || '-'}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ ml: 1, flexShrink: 0 }}>
                                        <Chip
                                            icon={isSudah ? <CheckCircleIcon sx={{ fontSize: 14 }} /> : <PendingIcon sx={{ fontSize: 14 }} />}
                                            label={isSudah ? 'Sudah' : 'Belum'}
                                            size="small"
                                            sx={{
                                                fontSize: 10,
                                                fontWeight: 700,
                                                height: 22,
                                                borderRadius: 2,
                                                bgcolor: isSudah ? '#D1FAE5' : '#FEF3C7',
                                                color: isSudah ? '#065F46' : '#92400E',
                                            }}
                                        />
                                    </Box>
                                </Box>
                            </CardContent>
                        </Card>
                    );
                })
            )}

            {/* ================= DIALOG DETAIL / EDIT KOMPENSASI ================= */}
            <Dialog
                open={!!selectedPO}
                onClose={closeDetail}
                maxWidth="sm"
                fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}
            >
                <DialogTitle sx={{ bgcolor: BLUE, color: 'white', fontWeight: 700, fontSize: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 700 }}>Detail Kompensasi</Typography>
                    <IconButton size="small" onClick={closeDetail} sx={{ color: 'white' }}>
                        <CloseIcon sx={{ fontSize: 20 }} />
                    </IconButton>
                </DialogTitle>

                <DialogContent sx={{ p: 2.5 }}>
                    {selectedPO && (
                        <>
                            {/* Info PO */}
                            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#F9FAFB', borderRadius: 2 }}>
                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, mb: 0.5 }}>{selectedPO.nomorPO || '-'}</Typography>
                                <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>{selectedPO.namaSekolah || '-'}</Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>{selectedPO.namaKantin || '-'} • {toDMY(selectedPO.tanggal)}</Typography>
                                <Typography sx={{ fontSize: 10, color: '#10B981', mt: 0.25, fontWeight: 600 }}>
                                    📦 Tanggal PO Datang: {toDMY(selectedPO.tanggalPODatang) || '-'}
                                </Typography>
                                <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>Total Qty: {selectedPO.totalQty || 0}</Typography>
                            </Box>

                            <Divider sx={{ my: 1.5 }} />

                            {/* Checkbox Kompensasi Diberikan */}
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

                            {/* Jenis Kompensasi */}
                            <TextField
                                label="Jenis Kompensasi"
                                value={jenisKompensasi}
                                onChange={(e) => setJenisKompensasi(e.target.value)}
                                size="small"
                                fullWidth
                                placeholder="Contoh: Uang tunai, Voucher, Produk..."
                                sx={tfStyle}
                            />

                            {/* Jumlah Kompensasi */}
                            <TextField
                                label="Jumlah Kompensasi (Rp)"
                                value={jumlahKompensasi}
                                onChange={(e) => setJumlahKompensasi(e.target.value.replace(/\D/g, ''))}
                                size="small"
                                fullWidth
                                type="tel"
                                placeholder="0"
                                sx={tfStyle}
                            />

                            {/* Upload Foto */}
                            <UploadFoto />

                            {/* Catatan Kompensasi */}
                            <TextField
                                label="Catatan Kompensasi"
                                value={catatanKompensasi}
                                onChange={(e) => setCatatanKompensasi(e.target.value)}
                                size="small"
                                fullWidth
                                multiline
                                rows={3}
                                placeholder="Tulis catatan jika ada..."
                                sx={tfStyle}
                            />

                            {/* Tombol Simpan */}
                            <Button
                                variant="contained"
                                fullWidth
                                onClick={handleSave}
                                disabled={saving}
                                startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                                sx={{
                                    mt: 1,
                                    bgcolor: BLUE,
                                    '&:hover': { bgcolor: BLUE_DARK },
                                    borderRadius: 2,
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    fontSize: 13,
                                    py: 1.2,
                                    boxShadow: '0 4px 12px rgba(0,84,166,0.2)',
                                }}
                            >
                                {saving ? 'Menyimpan...' : 'Simpan Kompensasi'}
                            </Button>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {/* LIGHTBOX PREVIEW FOTO */}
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