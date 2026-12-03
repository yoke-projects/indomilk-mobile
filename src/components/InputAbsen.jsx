// src/components/InputAbsen.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Accordion, AccordionSummary, AccordionDetails, Divider, Stack, Chip,
    List, ListItem, ListItemSecondaryAction, FormControlLabel,
    Radio, RadioGroup, FormControl, Dialog, DialogContent, DialogTitle, IconButton,
    Button, ToggleButton, ToggleButtonGroup, Grid
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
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
const GREEN = '#4CAF50', GREEN_DARK = '#388E3C', ORANGE = '#FF9800', BG = '#F0F4F8';

const tfNormal = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5 },
    '& .MuiInputLabel-root': { fontSize: 11 },
};
const tfDisabled = {
    mb: 1,
    '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 1.5, bgcolor: BLUE_SOFT, '& fieldset': { borderColor: '#bbdefb' } },
    '& .MuiInputBase-input.Mui-disabled': { color: '#000000 !important', WebkitTextFillColor: '#000000 !important', opacity: 1, fontWeight: 600 },
    '& .MuiInputLabel-root.Mui-disabled': { color: BLUE, WebkitTextFillColor: BLUE, opacity: 1, fontWeight: 600, fontSize: 11 },
};
const accStyle = { mb: 1, borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', '&:before': { display: 'none' } };
const accSummaryStyle = { minHeight: 44, '& .MuiAccordionSummary-content': { my: 0.5, justifyContent: 'center' } };
const accTitleStyle = { fontSize: 13, fontWeight: 700, color: BLUE };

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
    const [expandedSections, setExpandedSections] = useState({ s1: true, s2: true, s3: false });
    const [filterTanggalDari, setFilterTanggalDari] = useState('');
    const [filterTanggalSampai, setFilterTanggalSampai] = useState('');
    const [filterOpen, setFilterOpen] = useState(false);
    const [calendarDate, setCalendarDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(null);

    const isEditMode = editingId !== null;
    const toggleSection = (id) => setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));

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
                setMessage({ type: 'success', text: `Lokasi & jam ${jenis} berhasil dicapture!` });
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

    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleStatusMasuk = (value) => {
        const newData = { ...formData, statusAbsenMasuk: value };
        if (value === 'Absen In') {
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
        setExpandedSections({ s1: true, s2: true, s3: true });
        setView('form'); setMessage({ type: '', text: '' });
    };

    const onNew = () => {
        setEditingId(null);
        setFormData(getInitialFormData(user));
        setExpandedSections({ s1: true, s2: true, s3: false });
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

    const Upload = ({ field, label }) => (
        <Box sx={{ mb: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: BLUE, mb: 0.5, textAlign: 'center' }}>{label}</Typography>
            <label style={{ width: '100%', maxWidth: 280, border: '1.5px dashed ' + BLUE, background: '#f7fbff', color: BLUE, borderRadius: 8, padding: '8px', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {uploading[field] !== undefined ? <CircularProgress size={14} /> : 'Pilih Foto'}
                {uploading[field] !== undefined ? ` Upload ${uploading[field]}%` : ''}
                <input type="file" hidden accept="image/*" onChange={(e) => handleFile(e, field)} />
            </label>
            {formData[field] && (
                <Box sx={{ mt: 1, position: 'relative', borderRadius: 1.5, overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,0.1)', maxWidth: 200, border: '1px solid #e6ebf1', cursor: 'pointer' }}
                    onClick={() => setPreviewImage(formData[field])}>
                    <img src={formData[field]} alt={label} style={{ width: '100%', maxHeight: 120, objectFit: 'cover', display: 'block' }} />
                    <Box sx={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 0.5 }}>
                        <Box sx={{ background: 'rgba(0,84,166,0.9)', color: '#fff', borderRadius: 5, padding: '3px 6px', fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.3 }}>
                            <ZoomInIcon sx={{ fontSize: 12 }} /> Lihat
                        </Box>
                        <button type="button" onClick={(e) => { e.stopPropagation(); delImage(field); }}
                            style={{ background: 'rgba(211,47,47,0.9)', color: '#fff', border: 'none', borderRadius: 5, padding: '3px 6px', fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>
                            Hapus
                        </button>
                    </Box>
                </Box>
            )}
        </Box>
    );

    const StatusChip = ({ value }) => {
        if (!value) return <Chip label="-" size="small" sx={{ fontSize: 10 }} />;
        const v = value.toLowerCase().trim();
        if (v.includes('absen')) return <Chip icon={<CheckCircleIcon sx={{ fontSize: 14 }} />} label={value} size="small" sx={{ fontSize: 10, bgcolor: '#e8f5e9', color: '#2e7d32', fontWeight: 600 }} />;
        if (v.includes('sakit')) return <Chip icon={<SickIcon sx={{ fontSize: 14 }} />} label={value} size="small" sx={{ fontSize: 10, bgcolor: '#fff3e0', color: '#e65100', fontWeight: 600 }} />;
        return <Chip label={value} size="small" sx={{ fontSize: 10 }} />;
    };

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
        if (!absen) return '#f5f5f5';
        const masuk = String(absen.statusAbsenMasuk || '').toLowerCase();
        const pulang = String(absen.statusAbsenPulang || '').toLowerCase();
        if (masuk.includes('absen') && pulang.includes('absen')) return '#c8e6c9';
        if (masuk.includes('absen') && !pulang) return '#fff9c4';
        if (masuk.includes('sakit')) return '#ffe0b2';
        return '#f5f5f5';
    };

    /* ================= TAMPILAN LIST ================= */
    if (view === 'list') {
        return (
            <Box sx={{ maxWidth: 540, mx: 'auto', p: '14px 12px 40px', bgcolor: BG, minHeight: '100vh' }}>
                <Box sx={{ background: 'linear-gradient(135deg,' + BLUE + ',#0072d0)', color: '#fff', borderRadius: 3, p: '14px 16px', display: 'flex', alignItems: 'center', gap: 1.5, mb: 2, boxShadow: '0 6px 18px rgba(0,84,166,0.12)' }}>
                    <Typography sx={{ fontSize: 26 }}>📋</Typography>
                    <Box>
                        <Typography sx={{ m: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>Riwayat Absen Saya</Typography>
                        <Typography sx={{ m: 0, mt: 0.3, fontSize: 11, opacity: 0.9 }}>{user?.nama} | {user?.role}</Typography>
                    </Box>
                </Box>

                {message.text && <Alert severity={message.type} sx={{ mb: 1.5, borderRadius: 1.5, fontSize: 12 }}>{message.text}</Alert>}

                <button onClick={onNew} style={{ width: '100%', marginBottom: 14, border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg,' + GREEN + ',' + GREEN_DARK + ')', color: '#fff', fontWeight: 600, fontSize: 13, padding: '11px 14px', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 3px 10px rgba(76,175,80,0.3)' }}>+ Absen Baru</button>

                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <ToggleButtonGroup
                        value={viewMode}
                        exclusive
                        onChange={(e, val) => val && setViewMode(val)}
                        size="small"
                        fullWidth
                        sx={{ '& .MuiToggleButton-root': { border: '1px solid #e0e0e0', textTransform: 'none', fontSize: 12, px: 2 } }}
                    >
                        <ToggleButton value="list"><ViewListIcon sx={{ fontSize: 16, mr: 0.5 }} /> List</ToggleButton>
                        <ToggleButton value="calendar"><CalendarMonthIcon sx={{ fontSize: 16, mr: 0.5 }} /> Kalender</ToggleButton>
                    </ToggleButtonGroup>
                </Box>

                <Box sx={{ mb: 2 }}>
                    <Button
    variant="outlined"
    size="small"
    startIcon={<FilterListIcon sx={{ fontSize: 14 }} />}
    onClick={() => setFilterOpen(!filterOpen)}
    sx={{
        textTransform: 'none',
        borderRadius: 2,
        borderColor: BLUE,
        color: BLUE,
        mb: filterOpen ? 1 : 0,
        fontSize: 12,
        py: 0.5,
        px: 1.5
    }}
>
    Filter Tanggal {activeFilterCount > 0 && <Chip label={activeFilterCount} size="small" sx={{ ml: 1, height: 16, fontSize: 9, bgcolor: BLUE, color: '#fff' }} />}
</Button>

                    {filterOpen && (
                        <Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: 2, border: '1px solid #e0e0e0' }}>
                            <Grid container spacing={1.5} alignItems="center">
                                <Grid size={6}>
    <TextField
        type="date"
        value={filterTanggalDari}
        onChange={(e) => setFilterTanggalDari(e.target.value)}
        size="small"
        fullWidth
        sx={{
            '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 1.5 },
            '& .MuiInputLabel-root': { fontSize: 11 },
            '& input[type="date"]::-webkit-calendar-picker-indicator': { cursor: 'pointer' },
        }}
        InputLabelProps={{
            shrink: true,
            sx: { fontSize: 11, color: '#7a8a9a' }
        }}
        inputProps={{
            style: { fontSize: 12, padding: '10px 12px' }
        }}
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
            '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 1.5 },
            '& .MuiInputLabel-root': { fontSize: 11 },
            '& input[type="date"]::-webkit-calendar-picker-indicator': { cursor: 'pointer' },
        }}
        InputLabelProps={{
            shrink: true,
            sx: { fontSize: 11, color: '#7a8a9a' }
        }}
        inputProps={{
            style: { fontSize: 12, padding: '10px 12px' }
        }}
        placeholder="Sampai"
    />
</Grid>
                                <Grid size={12}>
                                    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                        <Button size="small" startIcon={<ClearIcon />} onClick={handleResetFilter} sx={{ textTransform: 'none', color: '#d32f2f', fontSize: 11 }}>Reset</Button>
                                    </Box>
                                </Grid>
                            </Grid>
                        </Box>
                    )}
                </Box>

                {loadingList ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={22} /></Box>
                ) : viewMode === 'calendar' ? (
                    <Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, bgcolor: '#fff', p: 1.5, borderRadius: 2, border: '1px solid #e0e0e0' }}>
                            <IconButton onClick={prevMonth} size="small"><ChevronLeftIcon /></IconButton>
                            <Box sx={{ textAlign: 'center' }}>
                                <Typography sx={{ fontSize: 14, fontWeight: 700, color: BLUE }}>{getNamaBulan(calendarDate)} {calendarDate.getFullYear()}</Typography>
                                <Button size="small" onClick={goToToday} sx={{ textTransform: 'none', fontSize: 10, color: BLUE, p: 0, minWidth: 0 }}>Hari Ini</Button>
                            </Box>
                            <IconButton onClick={nextMonth} size="small"><ChevronRightIcon /></IconButton>
                        </Box>

                        <Box sx={{ bgcolor: '#fff', borderRadius: 2, border: '1px solid #e0e0e0', p: 1 }}>
                            <Grid container spacing={0.5} sx={{ mb: 0.5 }}>
                                {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(d => (
                                    <Grid size={12/7} key={d}>
                                        <Typography sx={{ fontSize: 10, fontWeight: 700, color: '#7a8a9a', textAlign: 'center', py: 0.5 }}>{d}</Typography>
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
                                                        borderRadius: 1,
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        cursor: 'pointer',
                                                        border: isToday ? '2px solid ' + BLUE : '1px solid #e0e0e0',
                                                        transition: 'all 0.2s',
                                                        '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }
                                                    }}
                                                >
                                                    <Typography sx={{ fontSize: 11, fontWeight: isToday ? 700 : 500, color: isToday ? BLUE : '#333' }}>{day}</Typography>
                                                    {absen && (
                                                        <Box sx={{ display: 'flex', gap: 0.25, mt: 0.25 }}>
                                                            {absen.statusAbsenMasuk && <Box sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: absen.statusAbsenMasuk.includes('Absen') ? '#2e7d32' : '#e65100' }} />}
                                                            {absen.statusAbsenPulang && <Box sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: absen.statusAbsenPulang.includes('Absen') ? '#2e7d32' : '#757575' }} />}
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

                        <Box sx={{ mt: 1.5, p: 1.5, bgcolor: '#fff', borderRadius: 2, border: '1px solid #e0e0e0' }}>
                            <Typography sx={{ fontSize: 10, fontWeight: 600, color: '#7a8a9a', mb: 0.75 }}>Keterangan:</Typography>
                            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <Box sx={{ width: 16, height: 16, bgcolor: '#c8e6c9', borderRadius: 0.5 }} />
                                    <Typography sx={{ fontSize: 10 }}>Absen Lengkap</Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <Box sx={{ width: 16, height: 16, bgcolor: '#fff9c4', borderRadius: 0.5 }} />
                                    <Typography sx={{ fontSize: 10 }}>Belum Absen Pulang</Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <Box sx={{ width: 16, height: 16, bgcolor: '#ffe0b2', borderRadius: 0.5 }} />
                                    <Typography sx={{ fontSize: 10 }}>Sakit</Typography>
                                </Box>
                            </Box>
                        </Box>

                        {selectedDate && (
                            <Box sx={{ mt: 1.5, p: 1.5, bgcolor: '#fff', borderRadius: 2, border: '1px solid #e0e0e0' }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: BLUE }}>{toDMY(parseDMY(selectedDate.tanggal))}</Typography>
                                    <IconButton size="small" onClick={() => setSelectedDate(null)}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>
                                </Box>
                                <Box sx={{ display: 'flex', gap: 0.5, mb: 1 }}>
                                    <Chip label={`In: ${selectedDate.statusAbsenMasuk || '-'}`} size="small" sx={{ fontSize: 10, height: 22, bgcolor: '#e8f5e9', color: '#2e7d32' }} />
                                    <Chip label={`Out: ${selectedDate.statusAbsenPulang || 'Belum'}`} size="small" sx={{ fontSize: 10, height: 22, bgcolor: selectedDate.statusAbsenPulang?.includes('Absen') ? '#e8f5e9' : '#fff9c4', color: selectedDate.statusAbsenPulang?.includes('Absen') ? '#2e7d32' : '#f57f17' }} />
                                </Box>
                                <Typography sx={{ fontSize: 10, color: '#7a8a9a' }}>
                                    {selectedDate.jamAbsenMasuk && `Masuk: ${selectedDate.jamAbsenMasuk}`}
                                    {selectedDate.jamAbsenPulang && ` | Pulang: ${selectedDate.jamAbsenPulang}`}
                                </Typography>
                                <Button size="small" onClick={() => onEdit(selectedDate)} sx={{ mt: 1, textTransform: 'none', fontSize: 11, color: ORANGE }}>Edit Absen</Button>
                            </Box>
                        )}
                    </Box>
                ) : filteredAbsen.length === 0 ? (
                    <Box sx={{ textAlign: 'center', p: 3, color: '#7a8a9a', fontSize: 12 }}>Tidak ada data absen untuk periode ini.</Box>
                ) : (
                    <List sx={{ bgcolor: 'transparent' }}>
                        {filteredAbsen.map((absen) => {
                            const statusMasuk = absen.statusAbsenMasuk || '-';
                            const statusPulang = absen.statusAbsenPulang || 'Belum Absen';
                            const isBelumOut = statusPulang === 'Belum Absen' || !statusPulang;
                            const isOutAbsen = String(statusPulang).toLowerCase().includes('absen');
                            const isOutSakit = String(statusPulang).toLowerCase().includes('sakit');
                            const chipOutStyle = isBelumOut
                                ? { bgcolor: '#fff9c4', color: '#f57f17', fontWeight: 600 }
                                : isOutSakit
                                    ? { bgcolor: '#fff3e0', color: '#e65100', fontWeight: 600 }
                                    : { bgcolor: '#e8f5e9', color: '#2e7d32', fontWeight: 600 };

                            return (
                                <Box key={absen.id} sx={{ mb: 1, bgcolor: '#fff', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', border: '1px solid #e6ebf1' }}>
                                    <ListItem sx={{ py: 1.25, px: 1.5 }}>
                                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 14, fontWeight: 700, color: BLUE, lineHeight: 1.3 }}>{absen.tanggal || '-'}</Typography>
                                            <Box sx={{ display: 'flex', gap: 0.5, mt: 0.75, flexWrap: 'wrap' }}>
                                                <Chip label={`In: ${statusMasuk}`} size="small" sx={{ fontSize: 10, height: 22, bgcolor: statusMasuk.includes('Absen') ? '#e8f5e9' : '#fff3e0', color: statusMasuk.includes('Absen') ? '#2e7d32' : '#e65100', fontWeight: 600 }} />
                                                <Chip label={`Out: ${statusPulang}`} size="small" sx={{ fontSize: 10, height: 22, ...chipOutStyle }} />
                                            </Box>
                                            <Typography sx={{ fontSize: 10, color: '#7a8a9a', mt: 0.5 }}>
                                                {absen.jamAbsenMasuk ? `Masuk: ${absen.jamAbsenMasuk}` : ''}
                                                {absen.jamAbsenPulang ? ` | Pulang: ${absen.jamAbsenPulang}` : ''}
                                            </Typography>
                                        </Box>
                                        <ListItemSecondaryAction>
                                            <button onClick={() => onEdit(absen)} style={{ width: 30, height: 30, border: 'none', borderRadius: 7, cursor: 'pointer', background: '#fff3e0', color: ORANGE, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>Edit</button>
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
                    <Typography sx={{ fontSize: 15, fontWeight: 700, color: BLUE, lineHeight: 1.2 }}>{isEditMode ? 'Edit Absen (Read Only)' : 'Absen Hari Ini'}</Typography>
                    {isEditMode && <Typography sx={{ fontSize: 10.5, color: '#7a8a9a', mt: 0.2 }}>Hanya bisa ubah foto & remarks</Typography>}
                </Box>
            </Box>

            {message.text && <Alert severity={message.type} sx={{ mb: 1.5, borderRadius: 1.5, fontSize: 12 }}>{message.text}</Alert>}

            <form onSubmit={onSubmit}>
                <Accordion expanded={expandedSections.s1} onChange={() => toggleSection('s1')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>1. Info Personil (Otomatis)</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <TextField label="Tanggal" value={formData.tanggal} disabled size="small" fullWidth sx={tfDisabled} />
                            <Stack direction="row" spacing={1}>
                                <TextField label="Bulan" value={formData.bulan} disabled size="small" fullWidth sx={tfDisabled} />
                                <TextField label="Tahun" value={formData.tahun} disabled size="small" fullWidth sx={tfDisabled} />
                            </Stack>
                            <Divider sx={{ my: 1 }} />
                            <TextField label="User ID" value={formData.userid} disabled size="small" fullWidth sx={tfDisabled} />
                            <TextField label="Nama Personil" value={formData.namaPersonil} disabled size="small" fullWidth sx={tfDisabled} />
                            <Stack direction="row" spacing={1}>
                                <TextField label="Role" value={formData.role} disabled size="small" fullWidth sx={tfDisabled} />
                                <TextField label="Area" value={formData.area} disabled size="small" fullWidth sx={tfDisabled} />
                            </Stack>
                            <TextField label="Region" value={formData.region} disabled size="small" fullWidth sx={tfDisabled} />
                        </Box>
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s2} onChange={() => toggleSection('s2')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>2. Absen Masuk</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: BLUE, mb: 1, textAlign: 'center' }}>Status Absen Masuk</Typography>
                            {isEditMode ? (
                                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}><StatusChip value={formData.statusAbsenMasuk} /></Box>
                            ) : (
                                <FormControl component="fieldset" sx={{ mb: 1, width: '100%', display: 'flex', alignItems: 'center' }}>
                                    <RadioGroup row value={formData.statusAbsenMasuk} onChange={(e) => handleStatusMasuk(e.target.value)} sx={{ justifyContent: 'center' }}>
                                        <FormControlLabel value="Absen In" control={<Radio size="small" color="success" />} label={<Typography sx={{ fontSize: 12 }}>Absen In</Typography>} />
                                        <FormControlLabel value="Sakit" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Sakit</Typography>} />
                                    </RadioGroup>
                                </FormControl>
                            )}

                            {formData.statusAbsenMasuk && (
                                <>
                                    <TextField label="Jam Absen Masuk" value={formData.jamAbsenMasuk} disabled size="small" fullWidth sx={tfDisabled}
                                        InputProps={{ endAdornment: <AccessTimeIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                    <TextField label="Tag Lokasi Masuk (Lat, Long)" value={formData.tagLokasiMasuk} disabled size="small" fullWidth sx={tfDisabled} multiline rows={1}
                                        InputProps={{ endAdornment: <MyLocationIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                    {gettingLocation.masuk && (
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                                            <CircularProgress size={14} />
                                            <Typography sx={{ fontSize: 10, color: BLUE }}>Mendapatkan lokasi...</Typography>
                                        </Box>
                                    )}
                                </>
                            )}

                            <Upload field="fotoAbsenMasuk" label="Foto Absen Masuk" />
                        </Box>
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={expandedSections.s3} onChange={() => toggleSection('s3')} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>3. Absen Pulang</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <Typography sx={{ fontSize: 11, fontWeight: 600, color: BLUE, mb: 1, textAlign: 'center' }}>Status Absen Pulang</Typography>
                            {isEditMode ? (
                                <Box sx={{ mb: 1, display: 'flex', justifyContent: 'center' }}><StatusChip value={formData.statusAbsenPulang} /></Box>
                            ) : (
                                <FormControl component="fieldset" sx={{ mb: 1, width: '100%', display: 'flex', alignItems: 'center' }}>
                                    <RadioGroup row value={formData.statusAbsenPulang} onChange={(e) => handleStatusPulang(e.target.value)} sx={{ justifyContent: 'center' }}>
                                        <FormControlLabel value="Absen Out" control={<Radio size="small" color="success" />} label={<Typography sx={{ fontSize: 12 }}>Absen Out</Typography>} />
                                        <FormControlLabel value="Sakit" control={<Radio size="small" />} label={<Typography sx={{ fontSize: 12 }}>Sakit</Typography>} />
                                    </RadioGroup>
                                </FormControl>
                            )}

                            {formData.statusAbsenPulang && (
                                <>
                                    <TextField label="Jam Absen Pulang" value={formData.jamAbsenPulang} disabled size="small" fullWidth sx={tfDisabled}
                                        InputProps={{ endAdornment: <AccessTimeIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                    <TextField label="Tag Lokasi Pulang (Lat, Long)" value={formData.tagLokasiPulang} disabled size="small" fullWidth sx={tfDisabled} multiline rows={1}
                                        InputProps={{ endAdornment: <MyLocationIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                    {gettingLocation.pulang && (
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                                            <CircularProgress size={14} />
                                            <Typography sx={{ fontSize: 10, color: BLUE }}>Mendapatkan lokasi...</Typography>
                                        </Box>
                                    )}
                                </>
                            )}

                            <Upload field="fotoAbsenPulang" label="Foto Absen Pulang" />
                        </Box>
                    </AccordionDetails>
                </Accordion>

                <Accordion expanded={true} sx={accStyle}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accSummaryStyle}><Typography sx={accTitleStyle}>4. Remarks (Catatan)</Typography></AccordionSummary>
                    <AccordionDetails sx={{ py: 1.5, px: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', maxWidth: 360 }}>
                            <TextField label="Remarks" name="remarks" value={formData.remarks} onChange={handleChange} size="small" fullWidth multiline rows={3}
                                placeholder="Tulis catatan jika ada..." sx={isEditMode ? tfDisabled : tfNormal} disabled={isEditMode} />
                        </Box>
                    </AccordionDetails>
                </Accordion>

                <button type="submit" disabled={loadingSubmit} style={{ width: '100%', maxWidth: 360, margin: '14px auto 0', display: 'block', border: 'none', cursor: loadingSubmit ? 'wait' : 'pointer', color: '#fff', background: 'linear-gradient(135deg,' + BLUE + ',' + BLUE_DARK + ')', fontWeight: 700, fontSize: 13.5, padding: 13, borderRadius: 8, boxShadow: '0 4px 14px rgba(0,84,166,0.3)', opacity: loadingSubmit ? 0.7 : 1 }}>
                    {loadingSubmit ? <CircularProgress size={18} color="inherit" /> : null}
                    {loadingSubmit ? 'Menyimpan...' : (isEditMode ? 'Update Absen' : 'Simpan Absen')}
                </button>
            </form>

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