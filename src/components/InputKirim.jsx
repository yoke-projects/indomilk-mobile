// src/components/InputKirim.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, Chip, IconButton, Dialog, DialogContent,
    DialogTitle, Button, Divider, Grid, ToggleButton, ToggleButtonGroup
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import EditIcon from '@mui/icons-material/Edit';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingIcon from '@mui/icons-material/Pending';
import SearchIcon from '@mui/icons-material/Search';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { uploadToCloudinary } from '../utils/cloudinary';

/* ================= HELPER TANGGAL ================= */
const pad = (n) => String(n).padStart(2, '0');
const serialToObj = (s) => { const ms = Math.round((s - 25569) * 86400 * 1000); const d = new Date(ms); return isNaN(d) ? null : d; };
const toDMY = (v) => {
    if (v == null || v === '') return '-';
    if (typeof v === 'string') {
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) return v;
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y,m,d]=v.split('-'); return `${d}/${m}/${y}`; }
        if (/^\d{4}-\d{2}-\d{2}T/.test(v)) { const dt=new Date(v); if(!isNaN(dt)) return `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`; }
        if (/^\d{4,5}(\.\d+)?$/.test(v.trim())) { const dt=serialToObj(Number(v)); if(dt) return `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`; }
    }
    if (typeof v === 'number' && v >= 30000 && v < 60000) { const dt=serialToObj(v); if(dt) return `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`; }
    const dt = new Date(v); return isNaN(dt) ? '-' : `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()}`;
};
const toISO = (v) => {
    if (v == null || v === '') return '';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    if (typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v)) { const [d,m,y]=v.split('/'); return `${y}-${m}-${d}`; }
    const dmy = toDMY(v); if (dmy !== '-') { const [d,m,y]=dmy.split('/'); return `${y}-${m}-${d}`; }
    return '';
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

const cardStyle = { borderRadius: 3, border: '1px solid #E8ECF1', boxShadow: '0 2px 12px rgba(0,0,0,0.04)', mb: 1.5 };
const sectionTitleStyle = { fontSize: 13, fontWeight: 700, color: '#1A1A1A', mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 };
const tfStyle = {
    mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: 'white' },
    '& .MuiInputLabel-root': { fontSize: 11, color: '#8B95A5' }, '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' },
};
const tfDisabled = {
    mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: '#F9FAFB' },
    '& .MuiInputBase-input.Mui-disabled': { color: '#1A1A1A !important', WebkitTextFillColor: '#1A1A1A !important', opacity: 1, fontWeight: 500 },
    '& .MuiInputLabel-root.Mui-disabled': { color: '#8B95A5 !important', WebkitTextFillColor: '#8B95A5 !important', opacity: 1, fontSize: 11 },
};

/* ================= STATE AWAL FORM KIRIM ================= */
const getInitialKirimForm = (poData) => {
    if (!poData) return {};
    return {
        ...poData,
        tanggalPODatang: toISO(poData.tanggalPODatang) || '',
        tglFakturTerbit: toISO(poData.tglFakturTerbit) || '',
        nominalInvoice: poData.nominalInvoice ? String(poData.nominalInvoice) : '',
        fotoSuratJalan: poData.fotoSuratJalan || '',
        fotoInvoice: poData.fotoInvoice || '',
        fotoBuktiPembayaran: poData.fotoBuktiPembayaran || '',
        fotoBarangPODiantar: poData.fotoBarangPODiantar || '',
        uhtCokelat: poData.uhtCokelat || '',
        uhtCokelatLess: poData.uhtCokelatLess || '',
        uhtStroberi: poData.uhtStroberi || '',
        uhtVanila: poData.uhtVanila || '',
        uhtFullCream: poData.uhtFullCream || '',
        botolStroberi: poData.botolStroberi || '',
        botolCokelat: poData.botolCokelat || '',
        botolMelon: poData.botolMelon || '',
        yogurtOriginal: poData.yogurtOriginal || '',
        yogurtBlueberry: poData.yogurtBlueberry || '',
        yogurtStrawberry: poData.yogurtStrawberry || '',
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

/* ================= KOMPONEN UTAMA ================= */
export default function InputKirim() {
    const { user } = useAuth();
    const [view, setView] = useState('list');
    const [selectedPO, setSelectedPO] = useState(null);
    const [kirimId, setKirimId] = useState(null);
    const [poDataList, setPoDataList] = useState([]);
    const [poKirimMap, setPoKirimMap] = useState({});
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusTab, setStatusTab] = useState('belum');
    const [kirimForm, setKirimForm] = useState({});
    const [uploading, setUploading] = useState({});
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [previewImage, setPreviewImage] = useState(null);

    /* ---------- FETCH DATA (FILTER BY AREA) ---------- */
    const fetchData = async () => {
        setLoading(true);
        try {
            const userArea = user?.area;
            if (!userArea) return;

            // Fetch po_data berdasarkan area
            const poSnap = await get(query(ref(db, 'po_data'), orderByChild('area'), equalTo(userArea)));
            const poList = poSnap.exists() ? Object.keys(poSnap.val()).map(k => ({ id: k, ...poSnap.val()[k] })) : [];

            // Fetch po_kirim_data berdasarkan area
            const kirimSnap = await get(query(ref(db, 'po_kirim_data'), orderByChild('area'), equalTo(userArea)));
            const kirimList = kirimSnap.exists() ? Object.keys(kirimSnap.val()).map(k => ({ id: k, ...kirimSnap.val()[k] })) : [];

            const kirimMap = {};
            kirimList.forEach(k => {
                if (k.poDataId) kirimMap[k.poDataId] = k;
            });

            setPoDataList(poList.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)));
            setPoKirimMap(kirimMap);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };
    useEffect(() => { fetchData(); }, [user?.area]);

    /* ---------- FILTERED LIST ---------- */
    const filteredPOs = useMemo(() => {
        const q = search.toLowerCase().trim();
        return poDataList.filter(p => {
            const sudahDikirim = !!poKirimMap[p.id];
            if (statusTab === 'belum' && sudahDikirim) return false;
            if (statusTab === 'sudah' && !sudahDikirim) return false;
            if (q && !(
                (p.namaSekolah || '').toLowerCase().includes(q) ||
                (p.namaKantin || '').toLowerCase().includes(q) ||
                (p.nomorPO || '').toLowerCase().includes(q)
            )) return false;
            return true;
        });
    }, [poDataList, poKirimMap, search, statusTab]);

    /* ---------- OPEN FORM ---------- */
    const openForm = (po) => {
        setSelectedPO(po);
        const existingKirim = poKirimMap[po.id];
        setKirimId(existingKirim ? existingKirim.id : null);
        setKirimForm(getInitialKirimForm(existingKirim || po));
        setView('form');
        setMessage({ type: '', text: '' });
    };

    /* ---------- HANDLERS ---------- */
    const handleChange = (e) => setKirimForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    const handleNumber = (e) => setKirimForm(prev => ({ ...prev, [e.target.name]: e.target.value.replace(/\D/g, '') }));

    const handleFile = async (e, key) => {
        const f = e.target.files[0]; if (!f) return;
        if (!f.type.startsWith('image/')) return setMessage({ type: 'error', text: 'File harus gambar.' });
        if (f.size > 10 * 1024 * 1024) return setMessage({ type: 'error', text: 'Maksimal 10MB.' });
        setUploading(p => ({ ...p, [key]: 0 }));
        try {
            const compressed = await compressImage(f, 800, 0.6);
            const url = await uploadToCloudinary(compressed, pr => setUploading(p => ({ ...p, [key]: pr })));
            setKirimForm(prev => ({ ...prev, [key]: url }));
            setMessage({ type: 'success', text: 'Foto berhasil diupload!' });
        } catch (err) { setMessage({ type: 'error', text: 'Upload gagal: ' + err.message }); }
        finally { setUploading(p => { const s = { ...p }; delete s[key]; return s; }); }
    };
    const delImage = (key) => setKirimForm(prev => ({ ...prev, [key]: '' }));

    const onSubmit = async (e) => {
        e.preventDefault(); setLoadingSubmit(true); setMessage({ type: '', text: '' });
        if (!selectedPO) return;
        try {
            const totals = calculateAllTotals(kirimForm);
            const dataToSave = {
                ...kirimForm,
                ...totals,
                poDataId: selectedPO.id,
                userid: user?.uid || user?.userid || '',
                namaPersonil: selectedPO.namaPersonil || '',
                role: selectedPO.role || '',
                area: selectedPO.area || '',
                region: selectedPO.region || '',
                namaSekolah: selectedPO.namaSekolah || '',
                namaKantin: selectedPO.namaKantin || '',
                nomorPO: selectedPO.nomorPO || '',
                tanggal: selectedPO.tanggal || '',
                bulan: selectedPO.bulan || '',
                tahun: selectedPO.tahun || '',
                tanggalPembuatanPO: selectedPO.tanggalPembuatanPO || '',
                timestamp: new Date().toISOString(),
            };

            if (kirimId) {
                await set(ref(db, `po_kirim_data/${kirimId}`), dataToSave);
                setMessage({ type: 'success', text: 'Data pengiriman berhasil diupdate!' });
            } else {
                const newRef = push(ref(db, 'po_kirim_data'));
                await set(newRef, dataToSave);
                setKirimId(newRef.key);
                setMessage({ type: 'success', text: 'Data pengiriman berhasil disimpan!' });
            }

            await fetchData();
            setTimeout(() => { setView('list'); setSelectedPO(null); setKirimId(null); }, 1200);
        } catch (err) { setMessage({ type: 'error', text: 'Gagal: ' + err.message }); }
        finally { setLoadingSubmit(false); }
    };

    /* ---------- UPLOAD WIDGET ---------- */
    const Upload = ({ field, label }) => (
        <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 0.75, textAlign: 'center' }}>{label}</Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    Kamera<input type="file" hidden accept="image/*" capture="environment" onChange={(e) => handleFile(e, field)} />
                </label>
                <label style={{ flex: 1, border: '2px dashed #D1D5DB', background: '#F9FAFB', color: BLUE, borderRadius: 12, padding: '10px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    Galeri<input type="file" hidden accept="image/*" onChange={(e) => handleFile(e, field)} />
                </label>
            </Box>
            {uploading[field] !== undefined && (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                    <CircularProgress size={14} sx={{ color: BLUE }} /><Typography sx={{ fontSize: 10, color: BLUE }}>Upload {uploading[field]}%</Typography>
                </Box>
            )}
            {kirimForm[field] && (
                <Box sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', maxWidth: 200, mx: 'auto', border: '1px solid #E8ECF1', cursor: 'pointer' }} onClick={() => setPreviewImage(kirimForm[field])}>
                    <img src={kirimForm[field]} alt={label} style={{ width: '100%', maxHeight: 120, objectFit: 'cover', display: 'block' }} />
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
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.5 }}>Input Kiriman - Area {user?.area || '-'}</Typography>
                    <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Kelola pengiriman PO area Anda</Typography>
                </Box>
                {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}

                {/* Status Tab */}
                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <ToggleButtonGroup value={statusTab} exclusive onChange={(e, val) => val && setStatusTab(val)} size="small" fullWidth
                        sx={{ '& .MuiToggleButton-root': { border: '1px solid #E8ECF1', textTransform: 'none', fontSize: 12, px: 2, borderRadius: 2, '&.Mui-selected': { bgcolor: BLUE_SOFT, color: BLUE, fontWeight: 600 } } }}>
                        <ToggleButton value="belum">
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <PendingIcon sx={{ fontSize: 14, color: ORANGE }} />
                                Belum Dikirim ({poDataList.filter(p => !poKirimMap[p.id]).length})
                            </Box>
                        </ToggleButton>
                        <ToggleButton value="sudah">
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <CheckCircleIcon sx={{ fontSize: 14, color: GREEN }} />
                                Sudah Dikirim ({Object.keys(poKirimMap).length})
                            </Box>
                        </ToggleButton>
                    </ToggleButtonGroup>
                </Box>

                {/* Search */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 1.5 }}>
                        <TextField fullWidth size="small" placeholder="Cari sekolah, kantin, atau nomor PO..." value={search} onChange={(e) => setSearch(e.target.value)}
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: 12 }, '& .MuiInputLabel-root': { fontSize: 11 } }}
                            InputProps={{ startAdornment: <SearchIcon sx={{ color: '#8B95A5', fontSize: 18, mr: 0.5 }} /> }} />
                    </CardContent>
                </Card>

                {/* List */}
                {loading ? (<Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} sx={{ color: BLUE }} /></Box>)
                    : filteredPOs.length === 0 ? (<Card sx={cardStyle}><CardContent sx={{ p: 4, textAlign: 'center' }}><Typography sx={{ fontSize: 13, color: '#8B95A5' }}>{search ? 'Tidak ada PO yang cocok.' : `Tidak ada PO ${statusTab === 'belum' ? 'yang belum dikirim' : 'yang sudah dikirim'} di area ${user?.area}.`}</Typography></CardContent></Card>)
                    : filteredPOs.map((po) => {
                            const sudahDikirim = !!poKirimMap[po.id];
                            const kirimData = poKirimMap[po.id];
                            return (
                                <Card key={po.id} sx={{ ...cardStyle, cursor: 'pointer', borderLeft: `4px solid ${sudahDikirim ? GREEN : ORANGE}`, transition: 'all 0.2s', '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' } }} onClick={() => openForm(po)}>
                                    <CardContent sx={{ p: 1.5 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE, lineHeight: 1.3, mb: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{po.nomorPO || '-'}</Typography>
                                                <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#1A1A1A' }}>{po.namaSekolah || '-'}</Typography>
                                                <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>{po.namaKantin || '-'} • {toDMY(po.tanggal)}</Typography>
                                                {sudahDikirim && kirimData?.tanggalPODatang && (
                                                    <Typography sx={{ fontSize: 10, color: GREEN, mt: 0.25, fontWeight: 600 }}>📦 Datang: {toDMY(kirimData.tanggalPODatang)}</Typography>
                                                )}
                                            </Box>
                                            <Box sx={{ ml: 1, flexShrink: 0 }}>
                                                <Chip icon={sudahDikirim ? <CheckCircleIcon sx={{ fontSize: 14 }} /> : <PendingIcon sx={{ fontSize: 14 }} />}
                                                    label={sudahDikirim ? 'Sudah' : 'Belum'} size="small"
                                                    sx={{ fontSize: 10, height: 22, borderRadius: 2, bgcolor: sudahDikirim ? '#D1FAE5' : '#FEF3C7', color: sudahDikirim ? '#065F46' : '#92400E', fontWeight: 600 }} />
                                            </Box>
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
    const totals = calculateAllTotals(kirimForm);
    return (
        <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <IconButton onClick={() => { setView('list'); setSelectedPO(null); setKirimId(null); }} sx={{ color: '#6B7280', bgcolor: 'white', border: '1px solid #E8ECF1', width: 36, height: 36, mr: 1.5, '&:hover': { bgcolor: '#F9FAFB' } }}><ChevronLeftIcon sx={{ fontSize: 20 }} /></IconButton>
                <Box sx={{ flexGrow: 1 }}>
                    <Typography sx={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', lineHeight: 1.2 }}>{kirimId ? 'Edit Kiriman' : 'Input Kiriman Baru'}</Typography>
                    <Typography sx={{ fontSize: 11, color: '#8B95A5', mt: 0.25 }}>{selectedPO?.nomorPO || ''}</Typography>
                </Box>
            </Box>
            {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}
            <form onSubmit={onSubmit}>
                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: BLUE }} /> Info PO</Typography>
                    <Grid container spacing={1.5}>
                        <Grid size={12}><TextField label="Nomor PO" value={selectedPO?.nomorPO || ''} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={12}><TextField label="Nama Sekolah" value={selectedPO?.namaSekolah || ''} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={12}><TextField label="Nama Kantin" value={selectedPO?.namaKantin || ''} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={6}><TextField label="Tanggal PO" value={toDMY(selectedPO?.tanggal) || ''} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                        <Grid size={6}><TextField label="Nama Personil" value={selectedPO?.namaPersonil || ''} disabled size="small" fullWidth sx={tfDisabled} /></Grid>
                    </Grid>
                </CardContent></Card>

                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: GREEN }} /> Tanggal Pengiriman</Typography>
                    <TextField label="Tanggal PO Datang" name="tanggalPODatang" type="date" value={kirimForm.tanggalPODatang || ''} onChange={handleChange} size="small" fullWidth InputLabelProps={{ shrink: true }} sx={tfStyle} />
                    <TextField label="Tanggal Faktur Terbit" name="tglFakturTerbit" type="date" value={kirimForm.tglFakturTerbit || ''} onChange={handleChange} size="small" fullWidth InputLabelProps={{ shrink: true }} sx={tfStyle} />
                </CardContent></Card>

                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#8B5CF6' }} /> Qty Produk (Editable)</Typography>
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6B7280', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>UHT</Typography>
                    <TextField label="Cokelat" name="uhtCokelat" value={kirimForm.uhtCokelat || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Cokelat Less Sugar" name="uhtCokelatLess" value={kirimForm.uhtCokelatLess || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Stroberi" name="uhtStroberi" value={kirimForm.uhtStroberi || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Vanila" name="uhtVanila" value={kirimForm.uhtVanila || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Full Cream" name="uhtFullCream" value={kirimForm.uhtFullCream || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <Chip label={`Total UHT: ${totals.totalUHT}`} size="small" variant="outlined" sx={{ mb: 1.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />
                    <Divider sx={{ my: 1.5 }} />
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6B7280', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>Botol Cair</Typography>
                    <TextField label="Stroberi" name="botolStroberi" value={kirimForm.botolStroberi || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Cokelat" name="botolCokelat" value={kirimForm.botolCokelat || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Melon" name="botolMelon" value={kirimForm.botolMelon || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <Chip label={`Total Botol: ${totals.totalBotolCair}`} size="small" variant="outlined" sx={{ mb: 1.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />
                    <Divider sx={{ my: 1.5 }} />
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6B7280', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>Yogurt</Typography>
                    <TextField label="Original" name="yogurtOriginal" value={kirimForm.yogurtOriginal || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Blueberry" name="yogurtBlueberry" value={kirimForm.yogurtBlueberry || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <TextField label="Strawberry" name="yogurtStrawberry" value={kirimForm.yogurtStrawberry || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                    <Chip label={`Total Yogurt: ${totals.totalYogurt}`} size="small" variant="outlined" sx={{ mb: 1.5, fontSize: 10.5, fontWeight: 600, borderColor: BLUE, color: BLUE, bgcolor: BLUE_SOFT }} />
                    <Box sx={{ mt: 1.5, p: 1.5, bgcolor: BLUE_SOFT, borderRadius: 2, textAlign: 'center' }}>
                        <Typography sx={{ fontSize: 10, color: '#7a8a9a', letterSpacing: 0.5, fontWeight: 600 }}>TOTAL QTY</Typography>
                        <Typography sx={{ fontSize: 22, fontWeight: 800, color: BLUE, lineHeight: 1.1, mt: 0.5 }}>{totals.totalQty}</Typography>
                    </Box>
                </CardContent></Card>

                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ORANGE }} /> Keuangan</Typography>
                    <TextField label="Nominal Invoice (Rp)" name="nominalInvoice" value={kirimForm.nominalInvoice || ''} onChange={handleNumber} size="small" fullWidth type="tel" sx={tfStyle} />
                </CardContent></Card>

                <Card sx={cardStyle}><CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#EC4899' }} /> Foto Dokumentasi</Typography>
                    <Upload field="fotoSuratJalan" label="Foto Surat Jalan" />
                    <Upload field="fotoInvoice" label="Foto Invoice" />
                    <Upload field="fotoBuktiPembayaran" label="Foto Bukti Pembayaran" />
                    <Upload field="fotoBarangPODiantar" label="Foto Barang PO Diantar" />
                </CardContent></Card>

                <Button type="submit" variant="contained" fullWidth disabled={loadingSubmit} sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 700, fontSize: 14, py: 1.5, boxShadow: '0 4px 16px rgba(0,84,166,0.25)', mb: 2 }}>
                    {loadingSubmit ? <CircularProgress size={20} color="inherit" /> : null}
                    {loadingSubmit ? 'Menyimpan...' : (kirimId ? 'Update Kiriman' : 'Simpan Kiriman')}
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
