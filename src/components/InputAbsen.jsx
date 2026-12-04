// src/components/InputAbsen.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, Divider, Stack, Chip,
    List, ListItem, ListItemSecondaryAction, FormControlLabel,
    Radio, RadioGroup, FormControl, Dialog, DialogContent, DialogTitle, IconButton,
    Button, ToggleButton, ToggleButtonGroup, Grid, Paper
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SickIcon from '@mui/icons-material/Sick';
import ViewListIcon from '@mui/icons-material/ViewList';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FilterListIcon from '@mui/icons-material/FilterList';
import ClearIcon from '@mui/icons-material/Clear';
import EditIcon from '@mui/icons-material/Edit';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { uploadToCloudinary } from '../utils/cloudinary';

/* ================= HELPER TANGGAL & WAKTU ================= */
const pad = (n) => String(n).padStart(2, '0');
const toDMY = (date) => {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
};
const toISODate = (date) => {
    const y = date.getFullYear();
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
};
const parseDMY = (str) => {
    if (!str) return null;
    const parts = String(str).split('/');
    if (parts.length !== 3) return null;
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
    return new Date(y, m, d);
};
const getNamaBulan = (date) => ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'][date.getMonth()];
const getJamSekarang = () => {
    const now = new Date();
    return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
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
    mb: 2,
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

const tfStyle = {
    mb: 1.5,
    '& .MuiOutlinedInput-root': {
        fontSize: 13,
        borderRadius: 2,
        bgcolor: 'white',
    },
    '& .MuiInputLabel-root': { fontSize: 11, color: '#8B95A5' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: BLUE },
    '& .Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: BLUE, borderWidth: 2 },
};

const tfDisabledStyle = {
    mb: 1.5,
    '& .MuiOutlinedInput-root': {
        fontSize: 13,
        borderRadius: 2,
        bgcolor: '#F9FAFB',
    },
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
        statusAbsenMasuk: '',
        jamAbsenMasuk: '',
        tagLokasiMasuk: '',
        fotoAbsenMasuk: '',
        statusAbsenPulang: '',
        jamAbsenPulang: '',
        tagLokasiPulang: '',
        fotoAbsenPulang: '',
        remarks: '',
    };
};

/* ================= KOMPONEN UTAMA ================= */
export default function InputAbsen() {
    const { user } = useAuth();
    const [view, setView] = useState('list');
    const [viewMode, setViewMode] = useState('list');
    const [editingId, setEditingId] = useState(null);
    const [absenList, setAbsenList] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [formData, setFormData] = useState(getInitialFormData(user));
    const [uploading, setUploading] = useState({});
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [previewImage, setPreviewImage] = useState(null);
    const [gettingLocation, setGettingLocation] = useState({ masuk: false, pulang: false });
    const [filterTanggalDari, setFilterTanggalDari] = useState('');
    const [filterTanggalSampai, setFilterTanggalSampai] = useState('');
    const [filterOpen, setFilterOpen] = useState(false);
    const [calendarDate, setCalendarDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(null);

    const isEditMode = editingId !== null;

    const fetchUserAbsen = async () => {
        setLoadingList(true);
        try {
            const uid = user?.uid || user?.userid;
            if (!uid) return;
            const snap = await get(query(ref(db, 'absen_data'), orderByChild('userid'), equalTo(uid)));
            const list = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setAbsenList(list);
        } catch (e) { console.error(e); }
        finally { setLoadingList(false); }
    };
    useEffect(() => { if (view === 'list') fetchUserAbsen(); }, [view, user]);

    const filteredAbsen = useMemo(() => {
        return absenList.filter(a => {
            const tgl = parseDMY(a.tanggal);
            if (!tgl) return true;
            if (filterTanggalDari) {
                const dari = new Date(filterTanggalDari);
                if (tgl < dari) return false;
            }
            if (filterTanggalSampai) {
                const sampai = new Date(filterTanggalSampai);
                sampai.setHours(23, 59, 59);
                if (tgl > sampai) return false;
            }
            return true;
        });
    }, [absenList, filterTanggalDari, filterTanggalSampai]);

    const calendarData = useMemo(() => {
        const map = {};
        filteredAbsen.forEach(a => {
            const tgl = parseDMY(a.tanggal);
            if (tgl) {
                const key = toISODate(tgl);
                map[key] = a;
            }
        });
        return map;
    }, [filteredAbsen]);

    const handleResetFilter = () => {
        setFilterTanggalDari('');
        setFilterTanggalSampai('');
    };

    const activeFilterCount = (filterTanggalDari ? 1 : 0) + (filterTanggalSampai ? 1 : 0);

    /* ---------- GET LOKASI GPS ---------- */
    const getLokasi = (jenis) => {
        setGettingLocation(prev => ({ ...prev, [jenis]: true }));
        setMessage({ type: '', text: '' });

        if (!navigator.geolocation) {
            setGettingLocation(prev => ({ ...prev, [jenis]: false }));
            return setMessage({ type: 'error', text: 'Browser tidak mendukung geolokasi.' });
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                const lokasiStr = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
                const fieldLokasi = jenis === 'masuk' ? 'tagLokasiMasuk' : 'tagLokasiPulang';
                const fieldJam = jenis === 'masuk' ? 'jamAbsenMasuk' : 'jamAbsenPulang';

                setFormData(prev => ({
                    ...prev,
                    [fieldLokasi]: lokasiStr,
                    [fieldJam]: getJamSekarang(),
                }));
                setGettingLocation(prev => ({ ...prev, [jenis]: false }));
                setMessage({ type: 'success', text: `Lokasi & jam ${jenis} berhasil di-capture!` });
            },
            (error) => {
                setGettingLocation(prev => ({ ...prev, [jenis]: false }));
                let msg = 'Gagal mendapatkan lokasi.';
                if (error.code === 1) msg = 'Izin lokasi ditolak. Aktifkan izin lokasi di browser.';
                else if (error.code === 2) msg = 'Lokasi tidak tersedia.';
                else if (error.code === 3) msg = 'Timeout mendapatkan lokasi.';
                setMessage({ type: 'error', text: msg });
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    /* ---------- HANDLERS ---------- */
    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleStatusMasuk = (value) => {
        const newData = { ...formData, statusAbsenMasuk: value };
        if (value === 'Absen In') {
            // Auto-fill jam & lokasi, TAPI user masih bisa edit manual
            newData.jamAbsenMasuk = getJamSekarang();
            setTimeout(() => getLokasi('masuk'), 100);
        } else {
            newData.jamAbsenMasuk = '';
            newData.tagLokasiMasuk = '';
        }
        setFormData(newData);
    };

    const handleStatusPulang = (value) => {
        const newData = { ...formData, statusAbsenPulang: value };
        if (value === 'Absen Out') {
            newData.jamAbsenPulang = getJamSekarang();
            setTimeout(() => getLokasi('pulang'), 100);
        } else {
            newData.jamAbsenPulang = '';
            newData.tagLokasiPulang = '';
        }
        setFormData(newData);
    };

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

    const onEdit = (absen) => {
        setEditingId(absen.id);
        setFormData({ ...absen });
        setView('form'); setMessage({ type: '', text: '' });
    };

    const onNew = () => {
        setEditingId(null);
        setFormData(getInitialFormData(user));
        setView('form'); setMessage({ type: '', text: '' });
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        setLoadingSubmit(true);
        setMessage({ type: '', text: '' });

        if (!formData.statusAbsenMasuk) {
            setMessage({ type: 'error', text: 'Status Absen Masuk wajib diisi.' });
            setLoadingSubmit(false); return;
        }

        try {
            const dataToSave = {
                ...formData,
                timestamp: new Date().toISOString(),
                tanggal: toDMY(new Date()),
                bulan: getNamaBulan(new Date()),
                tahun: String(new Date().getFullYear()),
            };

            if (isEditMode) await set(ref(db, `absen_data/${editingId}`), dataToSave);
            else await set(push(ref(db, 'absen_data')), dataToSave);

            setMessage({ type: 'success', text: isEditMode ? 'Absen berhasil diupdate!' : 'Absen berhasil disimpan!' });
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

    /* ---------- STATUS CHIP ---------- */
    const StatusChip = ({ value, size = 'small' }) => {
        if (!value) return <Chip label="-" size={size} sx={{ fontSize: 10 }} />;
        const v = value.toLowerCase().trim();
        if (v.includes('absen')) return <Chip icon={<CheckCircleIcon sx={{ fontSize: 14 }} />} label={value} size={size} sx={{ fontSize: 10, bgcolor: '#D1FAE5', color: '#065F46', fontWeight: 600, borderRadius: 2 }} />;
        if (v.includes('sakit')) return <Chip icon={<SickIcon sx={{ fontSize: 14 }} />} label={value} size={size} sx={{ fontSize: 10, bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 600, borderRadius: 2 }} />;
        return <Chip label={value} size={size} sx={{ fontSize: 10 }} />;
    };

    /* ---------- CALENDAR HELPERS ---------- */
    const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
    const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

    const prevMonth = () => {
        const newDate = new Date(calendarDate);
        newDate.setMonth(newDate.getMonth() - 1);
        setCalendarDate(newDate);
    };
    const nextMonth = () => {
        const newDate = new Date(calendarDate);
        newDate.setMonth(newDate.getMonth() + 1);
        setCalendarDate(newDate);
    };
    const goToToday = () => setCalendarDate(new Date());

    const handleDateClick = (day) => {
        const year = calendarDate.getFullYear();
        const month = calendarDate.getMonth();
        const dateStr = toISODate(new Date(year, month, day));
        setSelectedDate(calendarData[dateStr] || null);
    };

    const getStatusColor = (absen) => {
        if (!absen) return '#F3F4F6';
        const masuk = String(absen.statusAbsenMasuk || '').toLowerCase();
        const pulang = String(absen.statusAbsenPulang || '').toLowerCase();
        if (masuk.includes('absen') && pulang.includes('absen')) return '#D1FAE5';
        if (masuk.includes('absen') && !pulang) return '#FEF3C7';
        if (masuk.includes('sakit')) return '#FEE2E2';
        return '#F3F4F6';
    };

    /* ================= TAMPILAN LIST ================= */
    if (view === 'list') {
        return (
            <Box>
                <Box sx={{ mb: 3 }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.5 }}>Riwayat Absen</Typography>
                    <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Kelola absensi harian Anda</Typography>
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
                        + Absen Baru
                    </Button>
                </Box>

                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <ToggleButtonGroup
                        value={viewMode}
                        exclusive
                        onChange={(e, val) => val && setViewMode(val)}
                        size="small"
                        fullWidth
                        sx={{
                            '& .MuiToggleButton-root': {
                                border: '1px solid #E8ECF1',
                                textTransform: 'none',
                                fontSize: 12,
                                px: 2,
                                borderRadius: 2,
                                '&.Mui-selected': {
                                    bgcolor: BLUE_SOFT,
                                    color: BLUE,
                                    fontWeight: 600,
                                },
                            },
                        }}
                    >
                        <ToggleButton value="list"><ViewListIcon sx={{ fontSize: 16, mr: 0.5 }} /> List</ToggleButton>
                        <ToggleButton value="calendar"><CalendarMonthIcon sx={{ fontSize: 16, mr: 0.5 }} /> Kalender</ToggleButton>
                    </ToggleButtonGroup>
                </Box>

                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2 }}>
                        <Button
                            variant="text"
                            size="small"
                            startIcon={<FilterListIcon sx={{ fontSize: 16 }} />}
                            onClick={() => setFilterOpen(!filterOpen)}
                            sx={{ textTransform: 'none', color: '#6B7280', fontSize: 12, p: 0 }}
                        >
                            Filter Tanggal {activeFilterCount > 0 && <Chip label={activeFilterCount} size="small" sx={{ ml: 1, height: 18, fontSize: 10, bgcolor: BLUE, color: '#fff' }} />}
                        </Button>

                        {filterOpen && (
                            <Box sx={{ mt: 1.5 }}>
                                <Grid container spacing={1.5} alignItems="center">
                                    <Grid size={6}>
                                        <TextField
                                            type="date"
                                            value={filterTanggalDari}
                                            onChange={(e) => setFilterTanggalDari(e.target.value)}
                                            size="small"
                                            fullWidth
                                            sx={{
                                                '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2 },
                                                '& .MuiInputLabel-root': { fontSize: 11 },
                                            }}
                                            InputLabelProps={{ shrink: true }}
                                            inputProps={{ style: { fontSize: 12, padding: '10px 12px' } }}
                                            placeholder="Dari"
                                        />
                                    </Grid>
                                    <Grid size={6}>
                                        <TextField
                                            type="date"
                                            value={filterTanggalSampai}
                                            onChange={(e) => setFilterTanggalSampai(e.target.value)}
                                            size="small"
                                            fullWidth
                                            sx={{
                                                '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2 },
                                                '& .MuiInputLabel-root': { fontSize: 11 },
                                            }}
                                            InputLabelProps={{ shrink: true }}
                                            inputProps={{ style: { fontSize: 12, padding: '10px 12px' } }}
                                            placeholder="Sampai"
                                        />
                                    </Grid>
                                    <Grid size={12}>
                                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                            <Button size="small" startIcon={<ClearIcon />} onClick={handleResetFilter} sx={{ textTransform: 'none', color: RED, fontSize: 11 }}>Reset</Button>
                                        </Box>
                                    </Grid>
                                </Grid>
                            </Box>
                        )}
                    </CardContent>
                </Card>

                {loadingList ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} sx={{ color: BLUE }} /></Box>
                ) : viewMode === 'calendar' ? (
                    <Card sx={cardStyle}>
                        <CardContent sx={{ p: 2 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <IconButton onClick={prevMonth} size="small"><ChevronLeftIcon /></IconButton>
                                <Box sx={{ textAlign: 'center' }}>
                                    <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#1A1A1A' }}>{getNamaBulan(calendarDate)} {calendarDate.getFullYear()}</Typography>
                                    <Button size="small" onClick={goToToday} sx={{ textTransform: 'none', fontSize: 10, color: BLUE, p: 0, minWidth: 0 }}>Hari Ini</Button>
                                </Box>
                                <IconButton onClick={nextMonth} size="small"><ChevronRightIcon /></IconButton>
                            </Box>

                            <Box sx={{ mb: 1 }}>
                                <Grid container spacing={0.5} sx={{ mb: 0.5 }}>
                                    {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(d => (
                                        <Grid size={12/7} key={d}>
                                            <Typography sx={{ fontSize: 10, fontWeight: 700, color: '#8B95A5', textAlign: 'center', py: 0.5 }}>{d}</Typography>
                                        </Grid>
                                    ))}
                                </Grid>

                                <Grid container spacing={0.5}>
                                    {(() => {
                                        const year = calendarDate.getFullYear();
                                        const month = calendarDate.getMonth();
                                        const daysInMonth = getDaysInMonth(year, month);
                                        const firstDay = getFirstDayOfMonth(year, month);
                                        const days = [];

                                        for (let i = 0; i < firstDay; i++) {
                                            days.push(<Grid size={12/7} key={`empty-${i}`}><Box sx={{ height: 50 }} /></Grid>);
                                        }

                                        for (let day = 1; day <= daysInMonth; day++) {
                                            const dateStr = toISODate(new Date(year, month, day));
                                            const absen = calendarData[dateStr];
                                            const bgColor = getStatusColor(absen);
                                            const isToday = toISODate(new Date()) === dateStr;

                                            days.push(
                                                <Grid size={12/7} key={day}>
                                                    <Box
                                                        onClick={() => handleDateClick(day)}
                                                        sx={{
                                                            height: 50,
                                                            bgcolor: bgColor,
                                                            borderRadius: 1.5,
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            cursor: 'pointer',
                                                            border: isToday ? '2px solid ' + BLUE : '1px solid #E8ECF1',
                                                            transition: 'all 0.2s',
                                                            '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }
                                                        }}
                                                    >
                                                        <Typography sx={{ fontSize: 11, fontWeight: isToday ? 700 : 500, color: isToday ? BLUE : '#374151' }}>{day}</Typography>
                                                        {absen && (
                                                            <Box sx={{ display: 'flex', gap: 0.25, mt: 0.25 }}>
                                                                {absen.statusAbsenMasuk && <Box sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: absen.statusAbsenMasuk.includes('Absen') ? GREEN : ORANGE }} />}
                                                                {absen.statusAbsenPulang && <Box sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: absen.statusAbsenPulang.includes('Absen') ? GREEN : '#9CA3AF' }} />}
                                                            </Box>
                                                        )}
                                                    </Box>
                                                </Grid>
                                            );
                                        }

                                        return days;
                                    })()}
                                </Grid>
                            </Box>

                            <Box sx={{ mt: 2, p: 1.5, bgcolor: '#F9FAFB', borderRadius: 2 }}>
                                <Typography sx={{ fontSize: 10, fontWeight: 600, color: '#8B95A5', mb: 0.75 }}>Keterangan:</Typography>
                                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <Box sx={{ width: 16, height: 16, bgcolor: '#D1FAE5', borderRadius: 1 }} />
                                        <Typography sx={{ fontSize: 10 }}>Absen Lengkap</Typography>
                                    </Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <Box sx={{ width: 16, height: 16, bgcolor: '#FEF3C7', borderRadius: 1 }} />
                                        <Typography sx={{ fontSize: 10 }}>Belum Absen Pulang</Typography>
                                    </Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <Box sx={{ width: 16, height: 16, bgcolor: '#FEE2E2', borderRadius: 1 }} />
                                        <Typography sx={{ fontSize: 10 }}>Sakit</Typography>
                                    </Box>
                                </Box>
                            </Box>

                            {selectedDate && (
                                <Card sx={{ mt: 2, borderRadius: 2, border: '1px solid #E8ECF1' }}>
                                    <CardContent sx={{ p: 2 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1A1A1A' }}>{toDMY(parseDMY(selectedDate.tanggal))}</Typography>
                                            <IconButton size="small" onClick={() => setSelectedDate(null)}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 0.75, mb: 1.5 }}>
                                            <StatusChip value={selectedDate.statusAbsenMasuk || '-'} />
                                            <StatusChip value={selectedDate.statusAbsenPulang || 'Belum Absen'} />
                                        </Box>
                                        <Typography sx={{ fontSize: 11, color: '#6B7280', mb: 1.5 }}>
                                            {selectedDate.jamAbsenMasuk && `Masuk: ${selectedDate.jamAbsenMasuk}`}
                                            {selectedDate.jamAbsenPulang && ` | Pulang: ${selectedDate.jamAbsenPulang}`}
                                        </Typography>
                                        <Button size="small" variant="outlined" onClick={() => onEdit(selectedDate)} sx={{ textTransform: 'none', fontSize: 11, color: BLUE, borderColor: BLUE, borderRadius: 2 }}>Edit Absen</Button>
                                    </CardContent>
                                </Card>
                            )}
                        </CardContent>
                    </Card>
                ) : filteredAbsen.length === 0 ? (
                    <Card sx={cardStyle}>
                        <CardContent sx={{ p: 4, textAlign: 'center' }}>
                            <Typography sx={{ fontSize: 13, color: '#8B95A5' }}>Tidak ada data absen untuk periode ini.</Typography>
                        </CardContent>
                    </Card>
                ) : (
                    <List sx={{ bgcolor: 'transparent' }}>
                        {filteredAbsen.map((absen) => {
                            const statusMasuk = absen.statusAbsenMasuk || '-';
                            const statusPulang = absen.statusAbsenPulang || 'Belum Absen';
                            const isBelumOut = statusPulang === 'Belum Absen' || !statusPulang;
                            const isOutAbsen = String(statusPulang).toLowerCase().includes('absen');
                            const isOutSakit = String(statusPulang).toLowerCase().includes('sakit');
                            const chipOutStyle = isBelumOut
                                ? { bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 600 }
                                : isOutSakit
                                    ? { bgcolor: '#FEE2E2', color: '#991B1B', fontWeight: 600 }
                                    : { bgcolor: '#D1FAE5', color: '#065F46', fontWeight: 600 };

                            return (
                                <Card key={absen.id} sx={{ ...cardStyle, mb: 1.5 }}>
                                    <ListItem sx={{ py: 1.5, px: 2 }}>
                                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#1A1A1A', lineHeight: 1.3, mb: 0.75 }}>{absen.tanggal || '-'}</Typography>
                                            <Box sx={{ display: 'flex', gap: 0.75, mb: 0.75 }}>
                                                <StatusChip value={statusMasuk} />
                                                <Chip label={`Out: ${statusPulang}`} size="small" sx={{ fontSize: 10, height: 22, ...chipOutStyle, borderRadius: 2 }} />
                                            </Box>
                                            <Typography sx={{ fontSize: 11, color: '#8B95A5' }}>
                                                {absen.jamAbsenMasuk && `Masuk: ${absen.jamAbsenMasuk}`}
                                                {absen.jamAbsenPulang && ` | Pulang: ${absen.jamAbsenPulang}`}
                                            </Typography>
                                        </Box>
                                        <ListItemSecondaryAction>
                                            <IconButton onClick={() => onEdit(absen)} sx={{ color: BLUE, bgcolor: BLUE_SOFT, width: 36, height: 36 }}>
                                                <EditIcon sx={{ fontSize: 18 }} />
                                            </IconButton>
                                        </ListItemSecondaryAction>
                                    </ListItem>
                                </Card>
                            );
                        })}
                    </List>
                )}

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
                    {isEditMode ? 'Edit Absen' : 'Absen Hari Ini'}
                </Typography>
                <Typography sx={{ fontSize: 11, color: '#8B95A5', mt: 0.25 }}>
                    {isEditMode ? 'Edit data absensi Anda' : 'Catat kehadiran Anda hari ini'}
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
                        Info Personil
                    </Typography>
                    <Grid container spacing={1.5}>
                        <Grid size={12}>
                            <TextField label="Tanggal" value={formData.tanggal} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                        <Grid size={6}>
                            <TextField label="Bulan" value={formData.bulan} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                        <Grid size={6}>
                            <TextField label="Tahun" value={formData.tahun} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                        <Grid size={12}><Divider sx={{ my: 1 }} /></Grid>
                        <Grid size={12}>
                            <TextField label="User ID" value={formData.userid} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                        <Grid size={12}>
                            <TextField label="Nama Personil" value={formData.namaPersonil} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                        <Grid size={6}>
                            <TextField label="Role" value={formData.role} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                        <Grid size={6}>
                            <TextField label="Area" value={formData.area} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                        <Grid size={12}>
                            <TextField label="Region" value={formData.region} disabled size="small" fullWidth sx={tfDisabledStyle} />
                        </Grid>
                    </Grid>
                </CardContent>
            </Card>

            {/* Section 2: Absen Masuk */}
            <Card sx={cardStyle}>
                <CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: GREEN }} />
                        Absen Masuk
                    </Typography>

                    <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 1 }}>Status Absen Masuk</Typography>
                    <FormControl component="fieldset" sx={{ mb: 2, width: '100%' }}>
                        <RadioGroup row value={formData.statusAbsenMasuk} onChange={(e) => handleStatusMasuk(e.target.value)}>
                            <FormControlLabel value="Absen In" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: GREEN } }} />} label={<Typography sx={{ fontSize: 12 }}>Absen In</Typography>} />
                            <FormControlLabel value="Sakit" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: ORANGE } }} />} label={<Typography sx={{ fontSize: 12 }}>Sakit</Typography>} />
                        </RadioGroup>
                    </FormControl>

                    {formData.statusAbsenMasuk && (
                        <>
                            {/* JAM ABSEN MASUK - DISABLED (auto-fill) */}
                            <TextField
                                label="Jam Absen Masuk"
                                name="jamAbsenMasuk"
                                value={formData.jamAbsenMasuk}
                                disabled
                                size="small"
                                fullWidth
                                sx={tfDisabledStyle}
                                InputProps={{
                                    endAdornment: <AccessTimeIcon sx={{ color: BLUE, fontSize: 18 }} />,
                                }}
                                helperText="Otomatis terisi saat pilih Absen In"
                                FormHelperTextProps={{ sx: { fontSize: 10, color: '#8B95A5' } }}
                            />

                            {/* TAG LOKASI MASUK - DISABLED (auto-fill) */}
                            <TextField
                                label="Tag Lokasi Masuk (Lat, Long)"
                                name="tagLokasiMasuk"
                                value={formData.tagLokasiMasuk}
                                disabled
                                size="small"
                                fullWidth
                                sx={tfDisabledStyle}
                                multiline
                                rows={1}
                                InputProps={{
                                    endAdornment: gettingLocation.masuk ? <CircularProgress size={16} sx={{ color: BLUE }} /> : <MyLocationIcon sx={{ color: BLUE, fontSize: 18 }} />,
                                }}
                                helperText="Otomatis terdeteksi saat pilih Absen In"
                                FormHelperTextProps={{ sx: { fontSize: 10, color: '#8B95A5' } }}
                            />
                        </>
                    )}

                    <Upload field="fotoAbsenMasuk" label="Foto Absen Masuk" />
                </CardContent>
            </Card>

            {/* Section 3: Absen Pulang */}
            <Card sx={cardStyle}>
                <CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ORANGE }} />
                        Absen Pulang
                    </Typography>

                    <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#6B7280', mb: 1 }}>Status Absen Pulang</Typography>
                    <FormControl component="fieldset" sx={{ mb: 2, width: '100%' }}>
                        <RadioGroup row value={formData.statusAbsenPulang} onChange={(e) => handleStatusPulang(e.target.value)}>
                            <FormControlLabel value="Absen Out" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: GREEN } }} />} label={<Typography sx={{ fontSize: 12 }}>Absen Out</Typography>} />
                            <FormControlLabel value="Sakit" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: ORANGE } }} />} label={<Typography sx={{ fontSize: 12 }}>Sakit</Typography>} />
                        </RadioGroup>
                    </FormControl>

                    {formData.statusAbsenPulang && (
                        <>
                            {/* JAM ABSEN PULANG - DISABLED (auto-fill) */}
                            <TextField
                                label="Jam Absen Pulang"
                                name="jamAbsenPulang"
                                value={formData.jamAbsenPulang}
                                disabled
                                size="small"
                                fullWidth
                                sx={tfDisabledStyle}
                                InputProps={{
                                    endAdornment: <AccessTimeIcon sx={{ color: BLUE, fontSize: 18 }} />,
                                }}
                                helperText="Otomatis terisi saat pilih Absen Out"
                                FormHelperTextProps={{ sx: { fontSize: 10, color: '#8B95A5' } }}
                            />

                            {/* TAG LOKASI PULANG - DISABLED (auto-fill) */}
                            <TextField
                                label="Tag Lokasi Pulang (Lat, Long)"
                                name="tagLokasiPulang"
                                value={formData.tagLokasiPulang}
                                disabled
                                size="small"
                                fullWidth
                                sx={tfDisabledStyle}
                                multiline
                                rows={1}
                                InputProps={{
                                    endAdornment: gettingLocation.pulang ? <CircularProgress size={16} sx={{ color: BLUE }} /> : <MyLocationIcon sx={{ color: BLUE, fontSize: 18 }} />,
                                }}
                                helperText="Otomatis terdeteksi saat pilih Absen Out"
                                FormHelperTextProps={{ sx: { fontSize: 10, color: '#8B95A5' } }}
                            />
                        </>
                    )}

                    <Upload field="fotoAbsenPulang" label="Foto Absen Pulang" />
                </CardContent>
            </Card>

            {/* Section 4: Remarks */}
            <Card sx={cardStyle}>
                <CardContent sx={{ p: 2.5 }}>
                    <Typography sx={sectionTitleStyle}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#8B95A5' }} />
                        Remarks (Catatan)
                    </Typography>
                    <TextField
                        label="Remarks"
                        name="remarks"
                        value={formData.remarks}
                        onChange={handleChange}
                        size="small"
                        fullWidth
                        multiline
                        rows={3}
                        placeholder="Tulis catatan jika ada..."
                        sx={tfStyle}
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
                {loadingSubmit ? 'Menyimpan...' : (isEditMode ? 'Update Absen' : 'Simpan Absen')}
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