// src/components/InputAbsen.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    TextField, CircularProgress, Alert, Box, Typography,
    Card, CardContent, Chip, IconButton, Dialog, DialogContent,
    DialogTitle, Button, Divider, Grid, Radio, RadioGroup, FormControl,
    FormControlLabel, ToggleButton, ToggleButtonGroup,
    Select, MenuItem, InputLabel
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import EditIcon from '@mui/icons-material/Edit';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FilterListIcon from '@mui/icons-material/FilterList';
import ClearIcon from '@mui/icons-material/Clear';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SickIcon from '@mui/icons-material/Sick';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import ViewListIcon from '@mui/icons-material/ViewList';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { db } from '../firebase';
import { ref, push, set, query, orderByChild, equalTo, get, onValue } from 'firebase/database';
import { useAuth } from '../context/AuthContext';
import { uploadToCloudinary } from '../utils/cloudinary';

/* ================= HELPER TANGGAL & WAKTU ================= */
const pad = (n) => String(n).padStart(2, '0');
const toDMY = (date) => {
    if (!date) return '-';
    if (date instanceof Date && !isNaN(date)) return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
    if (typeof date === 'string') {
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) return date;
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) { const [y, m, d] = date.split('-'); return `${d}/${m}/${y}`; }
    }
    return String(date);
};
const toISODate = (date) => {
    if (!date) return '';
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d)) return '';
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const parseDMY = (str) => {
    if (!str) return null;
    if (str instanceof Date) return isNaN(str) ? null : str;
    const parts = String(str).split('/');
    if (parts.length !== 3) return null;
    const d = parseInt(parts[0], 10), m = parseInt(parts[1], 10) - 1, y = parseInt(parts[2], 10);
    if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
    return new Date(y, m, d);
};
const getNamaBulan = (date) => ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'][date.getMonth()];
const getJamSekarang = () => { const n = new Date(); return `${pad(n.getHours())}:${pad(n.getMinutes())}:${pad(n.getSeconds())}`; };

/* ================= REVERSE GEOCODING (OpenStreetMap) ================= */
const getAlamatDariKoordinat = async (lat, lng) => {
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { headers: { 'Accept-Language': 'id' } });
        if (!res.ok) return null;
        const data = await res.json();
        const a = data.address || {};
        const parts = [a.road, a.house_number, a.suburb || a.village || a.hamlet, a.city || a.town || a.municipality || a.county, a.state || a.province].filter(Boolean);
        return parts.join(', ') || data.display_name || null;
    } catch (e) { console.error('Geocode gagal:', e); return null; }
};

/* ================= KOMPRES GAMBAR ================= */
const compressImage = (file, maxWidth = 1200, quality = 0.85) => {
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

/* ================= WATERMARK ================= */
const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
});

const wrapText = (ctx, text, maxWidth, maxLines) => {
    const words = String(text || '').split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; }
        else cur = test;
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
        const keep = lines.slice(0, maxLines);
        keep[maxLines - 1] = keep[maxLines - 1].replace(/\s+\.{3}$/, '') + '...';
        return keep;
    }
    return lines;
};

const drawWatermark = (img, info) => {
    const W = img.naturalWidth || img.width;
    const H = img.naturalHeight || img.height;
    const scale = W / 800;
    const stripH = Math.max(120, Math.round(W * 0.18));
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H + stripH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, H, W, stripH);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, H, W, Math.max(2, Math.round(2 * scale)));
    const padX = Math.round(24 * scale);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#111827';
    ctx.font = `800 ${Math.round(46 * scale)}px Arial, sans-serif`;
    const jamText = info.waktu || getJamSekarang();
    const jamX = padX;
    const jamY = H + Math.round(56 * scale);
    ctx.fillText(jamText, jamX, jamY);
    const jamW = ctx.measureText(jamText).width;
    const sepX = jamX + jamW + Math.round(18 * scale);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(sepX, H + Math.round(16 * scale), Math.max(3, Math.round(4 * scale)), Math.round(44 * scale));
    const textX = sepX + Math.round(18 * scale);
    ctx.fillStyle = '#111827';
    ctx.font = `800 ${Math.round(26 * scale)}px Arial, sans-serif`;
    ctx.fillText(String(info.namaPersonil || '-').toUpperCase(), textX, H + Math.round(40 * scale));
    ctx.fillStyle = '#6B7280';
    ctx.font = `500 ${Math.round(15 * scale)}px Arial, sans-serif`;
    const lat = info.latitude || (info.tagLokasi ? String(info.tagLokasi).split(',')[0].trim() : '-');
    const lng = info.longitude || (info.tagLokasi ? String(info.tagLokasi).split(',')[1] || '-' : '-');
    ctx.fillText(`${lat}, ${lng}`, textX, H + Math.round(60 * scale));
    ctx.fillStyle = '#374151';
    ctx.font = `500 ${Math.round(15 * scale)}px Arial, sans-serif`;
    const maxW = W - padX * 2;
    const lines = wrapText(ctx, info.alamat || '-', maxW, 2);
    let ay = H + Math.round(88 * scale);
    lines.forEach(l => { ctx.fillText(l, padX, ay); ay += Math.round(20 * scale); });
    return canvas;
};

const canvasToFile = (canvas, name) => new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
        if (blob) resolve(new File([blob], name, { type: 'image/jpeg' }));
        else reject(new Error('toBlob gagal'));
    }, 'image/jpeg', 0.92);
});

const addWatermarkFromFile = async (file, info) => {
    const url = URL.createObjectURL(file);
    try {
        const img = await loadImage(url);
        const canvas = drawWatermark(img, info);
        return await canvasToFile(canvas, file.name);
    } finally { URL.revokeObjectURL(url); }
};

const addWatermarkFromUrl = async (url, info) => {
    const img = await loadImage(url);
    const canvas = drawWatermark(img, info);
    return await canvasToFile(canvas, 'absen.jpg');
};

const downloadFile = (file) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

const blobToDataUrl = (blob) => new Promise((res, rej) => {
    const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob);
});

/* ================= WARNA & STYLE ================= */
const BLUE = '#0054A6', BLUE_DARK = '#003d7a', BLUE_SOFT = '#e3f2fd';
const GREEN = '#10B981', ORANGE = '#F59E0B', RED = '#EF4444', PURPLE = '#8B5CF6';
const cardStyle = { borderRadius: 3, border: '1px solid #E8ECF1', boxShadow: '0 2px 12px rgba(0,0,0,0.04)', mb: 1.5 };
const sectionTitleStyle = { fontSize: 13, fontWeight: 700, color: '#1A1A1A', mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 };
const tfStyle = { mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: 'white' }, '& .MuiInputLabel-root': { fontSize: 11, color: '#8B95A5' }, '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' } };
const tfDisabled = { mb: 1.5, '& .MuiOutlinedInput-root': { fontSize: 13, borderRadius: 2, bgcolor: '#F9FAFB' }, '& .MuiInputBase-input.Mui-disabled': { color: '#1A1A1A !important', WebkitTextFillColor: '#1A1A1A !important', opacity: 1, fontWeight: 500 }, '& .MuiInputLabel-root.Mui-disabled': { color: '#8B95A5 !important', WebkitTextFillColor: '#8B95A5 !important', opacity: 1, fontSize: 11 }, '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E8ECF1' } };

/* ================= STATE AWAL ================= */
const getInitialFormData = (user) => {
    const now = new Date();
    return {
        timestamp: now.toISOString(), tanggal: toDMY(now), bulan: getNamaBulan(now), tahun: String(now.getFullYear()),
        userid: '', namaPersonil: '', role: '',
        area: '', region: '', alamat: '',
        statusAbsenMasuk: '', jamAbsenMasuk: '', tagLokasiMasuk: '', latitude: '', longitude: '', fotoAbsenMasuk: '',
        statusAbsenPulang: '', jamAbsenPulang: '', tagLokasiPulang: '', latitudePulang: '', longitudePulang: '', fotoAbsenPulang: '',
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
    const [daftarUser, setDaftarUser] = useState([]);
    const [loadingUser, setLoadingUser] = useState(false);
    const [uploading, setUploading] = useState({});
    const [loadingSubmit, setLoadingSubmit] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [previewImage, setPreviewImage] = useState(null);
    const [gettingLocation, setGettingLocation] = useState({ masuk: false, pulang: false });
    const [gettingAlamat, setGettingAlamat] = useState(false);
    const [filterTanggalDari, setFilterTanggalDari] = useState('');
    const [filterTanggalSampai, setFilterTanggalSampai] = useState('');
    const [filterOpen, setFilterOpen] = useState(false);
    const [calendarDate, setCalendarDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(null);
    const rawFilesRef = useRef({});
    const isEditMode = editingId !== null;

    /* ---------- FETCH DAFTAR USER UNTUK DROPDOWN ---------- */
    useEffect(() => {
        if (view !== 'form') return;
        setLoadingUser(true);
        const unsub = onValue(ref(db, 'users'), (snap) => {
            const data = snap.val();
            console.log('📦 Data users dari Firebase:', data); // DEBUG
            const list = data ? Object.keys(data).map(uid => ({
                uid,
                ...(data[uid] || {})
            })) : [];

            // Tambah user login jika belum ada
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
            console.log('✅ Daftar user setelah sort:', list); // DEBUG
            setDaftarUser(list);
            setLoadingUser(false);
        }, (err) => {
            console.error('❌ Gagal fetch users:', err);
            setDaftarUser([]);
            setLoadingUser(false);
        });
        return () => unsub();
    }, [view, user]);

    /* ---------- AUTO-FILL SAAT USER ID DIPILIH ---------- */
    const handleUserIdChange = (e) => {
        const uid = e.target.value;
        console.log('🔄 User ID dipilih:', uid); // DEBUG
        console.log('📋 Daftar user tersedia:', daftarUser); // DEBUG

        const u = daftarUser.find(x => x.uid === uid);
        console.log('🔍 User yang ditemukan:', u); // DEBUG

        if (u) {
            // Coba berbagai kemungkinan nama field
            const namaPersonil = u.nama || u.namaPersonil || u.displayName || u.name || '';
            const role = u.role || u.jabatan || '';
            const area = u.area || u.wilayah || '';
            const region = u.region || u.regional || '';
            const userid = u.userid || u.uid || '';

            console.log('✅ Auto-fill data:', { namaPersonil, role, area, region, userid }); // DEBUG

            setFormData(p => ({
                ...p,
                userid: userid,
                namaPersonil: namaPersonil,
                role: role,
                area: area,
                region: region,
            }));
        } else {
            console.log('⚠️ User tidak ditemukan, reset field'); // DEBUG
            setFormData(p => ({ ...p, userid: '', namaPersonil: '', role: '', area: '', region: '' }));
        }
    };

    /* ---------- FETCH RIWAYAT ABSEN (HANYA PERSONIL YANG LOGIN) ---------- */
    const fetchUserAbsen = async () => {
        setLoadingList(true);
        try {
            const loginNama = user?.nama || user?.namaPersonil || '';
            if (!loginNama) { setAbsenList([]); setLoadingList(false); return; }
            const snap = await get(ref(db, 'absen_data'));
            const allList = snap.exists() ? Object.keys(snap.val()).map(k => ({ id: k, ...snap.val()[k] })) : [];
            const list = allList.filter(a => String(a.namaPersonil || '').trim() === loginNama.trim());
            list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
            setAbsenList(list);
        } catch (e) { console.error(e); }
        finally { setLoadingList(false); }
    };
    useEffect(() => { if (view === 'list') fetchUserAbsen(); }, [view, user?.nama, user?.namaPersonil]);

    /* ---------- FILTERED LIST ---------- */
    const filteredAbsen = useMemo(() => absenList.filter(a => {
        const tgl = parseDMY(a.tanggal);
        if (!tgl) return true;
        if (filterTanggalDari) { const dari = new Date(filterTanggalDari); if (tgl < dari) return false; }
        if (filterTanggalSampai) { const sampai = new Date(filterTanggalSampai); sampai.setHours(23,59,59); if (tgl > sampai) return false; }
        return true;
    }), [absenList, filterTanggalDari, filterTanggalSampai]);

    /* ---------- CALENDAR DATA ---------- */
    const calendarData = useMemo(() => {
        const map = {};
        filteredAbsen.forEach(a => { const tgl = parseDMY(a.tanggal); if (tgl) map[toISODate(tgl)] = a; });
        return map;
    }, [filteredAbsen]);

    const handleResetFilter = () => { setFilterTanggalDari(''); setFilterTanggalSampai(''); };
    const activeFilterCount = (filterTanggalDari ? 1 : 0) + (filterTanggalSampai ? 1 : 0);

    /* ---------- GET LOKASI GPS + AUTO ALAMAT ---------- */
    const getLokasi = async (jenis) => {
        setGettingLocation(p => ({ ...p, [jenis]: true }));
        setGettingAlamat(true);
        setMessage({ type: '', text: '' });
        if (!navigator.geolocation) {
            setGettingLocation(p => ({ ...p, [jenis]: false })); setGettingAlamat(false);
            return setMessage({ type: 'error', text: 'Browser tidak mendukung geolokasi.' });
        }
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                const lokasiStr = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
                const fLokasi = jenis === 'masuk' ? 'tagLokasiMasuk' : 'tagLokasiPulang';
                const fJam = jenis === 'masuk' ? 'jamAbsenMasuk' : 'jamAbsenPulang';
                const fLat = jenis === 'masuk' ? 'latitude' : 'latitudePulang';
                const fLng = jenis === 'masuk' ? 'longitude' : 'longitudePulang';
                let alamatOtomatis = '';
                try { alamatOtomatis = await getAlamatDariKoordinat(latitude, longitude) || ''; } catch (e) {}
                setFormData(p => ({
                    ...p,
                    [fLokasi]: lokasiStr,
                    [fJam]: getJamSekarang(),
                    [fLat]: latitude.toFixed(6),
                    [fLng]: longitude.toFixed(6),
                    alamat: p.alamat || alamatOtomatis,
                }));
                setGettingLocation(p => ({ ...p, [jenis]: false }));
                setGettingAlamat(false);
                setMessage({ type: 'success', text: `Lokasi & alamat ${jenis} berhasil di-capture!` });
            },
            (error) => {
                setGettingLocation(p => ({ ...p, [jenis]: false })); setGettingAlamat(false);
                let msg = 'Gagal mendapatkan lokasi.';
                if (error.code === 1) msg = 'Izin lokasi ditolak. Aktifkan izin lokasi di browser.';
                else if (error.code === 2) msg = 'Lokasi tidak tersedia.';
                else if (error.code === 3) msg = 'Timeout mendapatkan lokasi.';
                setMessage({ type: 'error', text: msg });
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
    };

    /* ---------- HANDLERS ---------- */
    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
    const handleStatusMasuk = (value) => {
        const newData = {
            ...formData, statusAbsenMasuk: value,
            statusAbsenPulang: value !== 'Absen In' ? '' : formData.statusAbsenPulang,
            jamAbsenPulang: value !== 'Absen In' ? '' : formData.jamAbsenPulang,
            tagLokasiPulang: value !== 'Absen In' ? '' : formData.tagLokasiPulang,
            fotoAbsenPulang: value !== 'Absen In' ? '' : formData.fotoAbsenPulang,
        };
        if (value) {
            newData.jamAbsenMasuk = getJamSekarang();
            setTimeout(() => getLokasi('masuk'), 100);
        } else { newData.jamAbsenMasuk = ''; newData.tagLokasiMasuk = ''; }
        setFormData(newData);
    };
    const handleStatusPulang = (value) => {
        const newData = { ...formData, statusAbsenPulang: value };
        if (value === 'Absen Out') { newData.jamAbsenPulang = getJamSekarang(); setTimeout(() => getLokasi('pulang'), 100); }
        else { newData.jamAbsenPulang = ''; newData.tagLokasiPulang = ''; }
        setFormData(newData);
    };
    const handleFile = async (e, key) => {
        const f = e.target.files[0]; if (!f) return;
        if (!f.type.startsWith('image/')) return setMessage({ type: 'error', text: 'File harus gambar.' });
        if (f.size > 10 * 1024 * 1024) return setMessage({ type: 'error', text: 'Maksimal 10MB.' });
        setUploading(p => ({ ...p, [key]: 0 }));
        try {
            const compressed = await compressImage(f, 1200, 0.85);
            rawFilesRef.current[key] = compressed;
            const dataUrl = await blobToDataUrl(compressed);
            setFormData(p => ({ ...p, [key]: dataUrl }));
            setMessage({ type: 'success', text: 'Foto siap. Watermark ditambahkan saat simpan.' });
        } catch (err) { setMessage({ type: 'error', text: 'Gagal: ' + err.message }); }
        finally { setUploading(p => { const s = { ...p }; delete s[key]; return s; }); }
    };
    const delImage = (key) => { delete rawFilesRef.current[key]; setFormData(p => ({ ...p, [key]: '' })); };
    const onEdit = (absen) => { setEditingId(absen.id); setFormData({ ...getInitialFormData(user), ...absen }); setView('form'); setMessage({ type: '', text: '' }); };
    const onNew = () => { setEditingId(null); setFormData(getInitialFormData(user)); setView('form'); setMessage({ type: '', text: '' }); };

    /* ---------- PROSES FOTO: WATERMARK -> UPLOAD -> DOWNLOAD ---------- */
    const processPhoto = async (field, info) => {
        const raw = rawFilesRef.current[field];
        let wmFile = null;
        if (raw) {
            wmFile = await addWatermarkFromFile(raw, info);
        } else if (formData[field] && String(formData[field]).startsWith('http')) {
            wmFile = await addWatermarkFromUrl(formData[field], info);
        }
        if (!wmFile) return null;
        const url = await uploadToCloudinary(wmFile);
        downloadFile(wmFile);
        return url;
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        setLoadingSubmit(true);
        setMessage({ type: '', text: '' });
        if (!formData.userid) {
            setMessage({ type: 'error', text: 'User ID wajib dipilih.' });
            setLoadingSubmit(false); return;
        }
        if (!formData.statusAbsenMasuk) {
            setMessage({ type: 'error', text: 'Status Absen Masuk wajib diisi.' });
            setLoadingSubmit(false); return;
        }
        try {
            const baseInfo = {
                namaPersonil: formData.namaPersonil, area: formData.area,
                latitude: formData.latitude, longitude: formData.longitude,
                tagLokasi: formData.tagLokasiMasuk, alamat: formData.alamat,
            };
            let urlMasuk = null;
            if (formData.fotoAbsenMasuk) {
                urlMasuk = await processPhoto('fotoAbsenMasuk', { ...baseInfo, waktu: formData.jamAbsenMasuk });
            }
            let urlPulang = null;
            if (formData.statusAbsenMasuk === 'Absen In' && formData.fotoAbsenPulang) {
                urlPulang = await processPhoto('fotoAbsenPulang', {
                    ...baseInfo, latitude: formData.latitudePulang, longitude: formData.longitudePulang,
                    tagLokasi: formData.tagLokasiPulang, waktu: formData.jamAbsenPulang,
                });
            }
            const dataToSave = {
                ...formData,
                fotoAbsenMasuk: urlMasuk || formData.fotoAbsenMasuk,
                fotoAbsenPulang: urlPulang || (formData.statusAbsenMasuk === 'Absen In' ? formData.fotoAbsenPulang : ''),
                timestamp: new Date().toISOString(),
                tanggal: toDMY(new Date()), bulan: getNamaBulan(new Date()), tahun: String(new Date().getFullYear()),
            };
            if (isEditMode) await set(ref(db, `absen_data/${editingId}`), dataToSave);
            else await set(push(ref(db, 'absen_data')), dataToSave);
            setMessage({ type: 'success', text: 'Absen tersimpan! Foto berwatermark sudah di-upload & di-download.' });
            rawFilesRef.current = {};
            setTimeout(() => { setView('list'); setEditingId(null); setFormData(getInitialFormData(user)); }, 1500);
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

            </Box>
            {uploading[field] !== undefined && (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 1 }}>
                    <CircularProgress size={14} sx={{ color: BLUE }} />
                    <Typography sx={{ fontSize: 10, color: BLUE }}>Memproses {uploading[field]}%</Typography>
                </Box>
            )}
            {formData[field] && (
                <Box sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', maxWidth: 220, mx: 'auto', border: '1px solid #E8ECF1', cursor: 'pointer' }} onClick={() => setPreviewImage(formData[field])}>
                    <img src={formData[field]} alt={label} style={{ width: '100%', maxHeight: 140, objectFit: 'cover', display: 'block' }} />
                    <Box sx={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 0.5 }}>
                        <Box sx={{ background: 'rgba(0,84,166,0.9)', color: '#fff', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.3 }}><ZoomInIcon sx={{ fontSize: 12 }} /> Lihat</Box>
                        <button type="button" onClick={(e) => { e.stopPropagation(); delImage(field); }} style={{ background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: 1, padding: '4px 6px', fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>Hapus</button>
                    </Box>
                </Box>
            )}
        </Box>
    );

    /* ---------- STATUS CHIP ---------- */
    const StatusChip = ({ value, size = 'small' }) => {
        if (!value) return <Chip label="-" size={size} sx={{ fontSize: 10, height: 22 }} />;
        const v = value.toLowerCase().trim();
        if (v.includes('absen')) return <Chip icon={<CheckCircleIcon sx={{ fontSize: 14 }} />} label={value} size={size} sx={{ fontSize: 10, height: 22, bgcolor: '#D1FAE5', color: '#065F46', fontWeight: 600, borderRadius: 2 }} />;
        if (v.includes('sakit')) return <Chip icon={<SickIcon sx={{ fontSize: 14 }} />} label={value} size={size} sx={{ fontSize: 10, height: 22, bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 600, borderRadius: 2 }} />;
        if (v.includes('izin')) return <Chip icon={<EventBusyIcon sx={{ fontSize: 14 }} />} label={value} size={size} sx={{ fontSize: 10, height: 22, bgcolor: '#E0E7FF', color: '#3730A3', fontWeight: 600, borderRadius: 2 }} />;
        return <Chip label={value} size={size} sx={{ fontSize: 10, height: 22 }} />;
    };

    /* ---------- CALENDAR HELPERS ---------- */
    const getDaysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
    const getFirstDayOfMonth = (y, m) => new Date(y, m, 1).getDay();
    const prevMonth = () => { const d = new Date(calendarDate); d.setMonth(d.getMonth() - 1); setCalendarDate(d); };
    const nextMonth = () => { const d = new Date(calendarDate); d.setMonth(d.getMonth() + 1); setCalendarDate(d); };
    const goToToday = () => setCalendarDate(new Date());
    const handleDateClick = (day) => { const y = calendarDate.getFullYear(), m = calendarDate.getMonth(); setSelectedDate(calendarData[toISODate(new Date(y, m, day))] || null); };
    const getStatusColor = (a) => {
        if (!a) return '#F3F4F6';
        const masuk = String(a.statusAbsenMasuk || '').toLowerCase(), pulang = String(a.statusAbsenPulang || '').toLowerCase();
        if (masuk.includes('izin')) return '#E0E7FF';
        if (masuk.includes('sakit')) return '#FEE2E2';
        if (masuk.includes('absen') && pulang.includes('absen')) return '#D1FAE5';
        if (masuk.includes('absen') && !pulang) return '#FEF3C7';
        return '#F3F4F6';
    };

    /* ================= TAMPILAN LIST ================= */
    if (view === 'list') {
        return (
            <Box>
                <Box sx={{ mb: 2 }}>
                    <Typography sx={{ fontSize: 20, fontWeight: 800, color: '#1A1A1A', mb: 0.5 }}>Riwayat Absen Saya</Typography>
                    <Typography sx={{ fontSize: 12, color: '#8B95A5' }}>Kelola absensi harian Anda - {user?.nama || user?.area || '-'}</Typography>
                </Box>
                {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}
                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <Button variant="contained" startIcon={<EditIcon sx={{ fontSize: 16 }} />} onClick={onNew} fullWidth sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 600, fontSize: 13, py: 1.2, boxShadow: '0 4px 12px rgba(0,84,166,0.2)' }}>+ Absen Baru</Button>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <ToggleButtonGroup value={viewMode} exclusive onChange={(e, val) => val && setViewMode(val)} size="small" fullWidth sx={{ '& .MuiToggleButton-root': { border: '1px solid #E8ECF1', textTransform: 'none', fontSize: 12, px: 2, borderRadius: 2, '&.Mui-selected': { bgcolor: BLUE_SOFT, color: BLUE, fontWeight: 600 } } }}>
                        <ToggleButton value="list"><ViewListIcon sx={{ fontSize: 16, mr: 0.5 }} /> List</ToggleButton>
                        <ToggleButton value="calendar"><CalendarMonthIcon sx={{ fontSize: 16, mr: 0.5 }} /> Kalender</ToggleButton>
                    </ToggleButtonGroup>
                </Box>
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2 }}>
                        <Button variant="text" size="small" startIcon={<FilterListIcon sx={{ fontSize: 16 }} />} onClick={() => setFilterOpen(!filterOpen)} sx={{ textTransform: 'none', color: '#6B7280', fontSize: 12, p: 0 }}>Filter Tanggal {activeFilterCount > 0 && <Chip label={activeFilterCount} size="small" sx={{ ml: 1, height: 18, fontSize: 10, bgcolor: BLUE, color: '#fff' }} />}</Button>
                        {filterOpen && (
                            <Box sx={{ mt: 1.5 }}>
                                <Grid container spacing={1.5} alignItems="center">
                                    <Grid size={{ xs: 12, sm: 6 }}><TextField type="date" value={filterTanggalDari} onChange={(e) => setFilterTanggalDari(e.target.value)} size="small" fullWidth sx={{ '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2 } }} InputLabelProps={{ shrink: true }} /></Grid>
                                    <Grid size={{ xs: 12, sm: 6 }}><TextField type="date" value={filterTanggalSampai} onChange={(e) => setFilterTanggalSampai(e.target.value)} size="small" fullWidth sx={{ '& .MuiOutlinedInput-root': { fontSize: 12, borderRadius: 2 } }} InputLabelProps={{ shrink: true }} /></Grid>
                                    <Grid size={12}><Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}><Button size="small" startIcon={<ClearIcon />} onClick={handleResetFilter} sx={{ textTransform: 'none', color: RED, fontSize: 11 }}>Reset</Button></Box></Grid>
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
                            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
                                {['Min','Sen','Sel','Rab','Kam','Jum','Sab'].map(d => (<Box key={d} sx={{ textAlign: 'center', py: 0.5 }}><Typography sx={{ fontSize: 10, fontWeight: 700, color: '#8B95A5' }}>{d}</Typography></Box>))}
                                {(() => {
                                    const y = calendarDate.getFullYear(), m = calendarDate.getMonth();
                                    const dim = getDaysInMonth(y, m), fd = getFirstDayOfMonth(y, m), todayStr = toISODate(new Date());
                                    const cells = [];
                                    for (let i = 0; i < fd; i++) cells.push(<Box key={`e${i}`} sx={{ height: 48 }} />);
                                    for (let day = 1; day <= dim; day++) {
                                        const ds = toISODate(new Date(y, m, day)), a = calendarData[ds], bg = getStatusColor(a), isToday = todayStr === ds;
                                        cells.push(
                                            <Box key={day} onClick={() => handleDateClick(day)} sx={{ height: 48, bgcolor: bg, borderRadius: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: isToday ? `2px solid ${BLUE}` : '1px solid #E8ECF1', '&:hover': { transform: 'scale(1.05)' } }}>
                                                <Typography sx={{ fontSize: 11, fontWeight: isToday ? 700 : 500, color: isToday ? BLUE : '#374151' }}>{day}</Typography>
                                                {a && (<Box sx={{ display: 'flex', gap: 0.25, mt: 0.25 }}>
                                                    {a.statusAbsenMasuk && <Box sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: String(a.statusAbsenMasuk).toLowerCase().includes('absen') ? GREEN : String(a.statusAbsenMasuk).toLowerCase().includes('izin') ? PURPLE : ORANGE }} />}
                                                    {a.statusAbsenPulang && <Box sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: String(a.statusAbsenPulang).toLowerCase().includes('absen') ? GREEN : '#9CA3AF' }} />}
                                                </Box>)}
                                            </Box>
                                        );
                                    }
                                    return cells;
                                })()}
                            </Box>
                            <Box sx={{ mt: 2, p: 1.5, bgcolor: '#F9FAFB', borderRadius: 2 }}>
                                <Typography sx={{ fontSize: 10, fontWeight: 600, color: '#8B95A5', mb: 0.75 }}>Keterangan:</Typography>
                                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                                    {[['#D1FAE5','Absen Lengkap'],['#FEF3C7','Belum Pulang'],['#FEE2E2','Sakit'],['#E0E7FF','Izin']].map(([c,l]) => (
                                        <Box key={l} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><Box sx={{ width: 16, height: 16, bgcolor: c, borderRadius: 1 }} /><Typography sx={{ fontSize: 10 }}>{l}</Typography></Box>
                                    ))}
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
                                            {selectedDate.statusAbsenMasuk === 'Absen In' && <StatusChip value={selectedDate.statusAbsenPulang || 'Belum Absen'} />}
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
                    <Card sx={cardStyle}><CardContent sx={{ p: 4, textAlign: 'center' }}><Typography sx={{ fontSize: 13, color: '#8B95A5' }}>Belum ada riwayat absen untuk {user?.nama || 'Anda'}.</Typography></CardContent></Card>
                ) : (
                    filteredAbsen.map((absen) => {
                        const masuk = absen.statusAbsenMasuk || '-';
                        const pulang = absen.statusAbsenPulang || 'Belum Absen';
                        const isIzin = String(masuk).toLowerCase().includes('izin');
                        const isSakit = String(masuk).toLowerCase().includes('sakit');
                        const isBelumOut = (pulang === 'Belum Absen' || !pulang) && masuk === 'Absen In';
                        let borderColor = '#D1FAE5';
                        if (isIzin) borderColor = '#E0E7FF'; else if (isSakit) borderColor = '#FEE2E2'; else if (isBelumOut) borderColor = '#FEF3C7';
                        return (
                            <Card key={absen.id} sx={{ ...cardStyle, cursor: 'pointer', borderLeft: `4px solid ${borderColor}`, '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' } }} onClick={() => onEdit(absen)}>
                                <CardContent sx={{ p: 1.5 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontSize: 14, fontWeight: 700, color: BLUE, lineHeight: 1.3, mb: 0.5 }}>{absen.tanggal || '-'}</Typography>
                                            <Box sx={{ display: 'flex', gap: 0.75, mb: 0.75 }}>
                                                <StatusChip value={masuk} />
                                                {masuk === 'Absen In' && <Chip label={`Out: ${pulang}`} size="small" sx={{ fontSize: 10, height: 22, borderRadius: 2, bgcolor: isBelumOut ? '#FEF3C7' : '#D1FAE5', color: isBelumOut ? '#92400E' : '#065F46', fontWeight: 600 }} />}
                                            </Box>
                                            <Typography sx={{ fontSize: 11, color: '#6B7280' }}>
                                                {absen.jamAbsenMasuk && `Masuk: ${absen.jamAbsenMasuk}`}
                                                {absen.jamAbsenPulang && ` | Pulang: ${absen.jamAbsenPulang}`}
                                            </Typography>
                                            <Typography sx={{ fontSize: 10, color: '#8B95A5', mt: 0.25 }}>{absen.namaPersonil || absen.userid || '-'}</Typography>
                                        </Box>
                                        <IconButton sx={{ color: BLUE, bgcolor: BLUE_SOFT, width: 36, height: 36 }}><EditIcon sx={{ fontSize: 18 }} /></IconButton>
                                    </Box>
                                </CardContent>
                            </Card>
                        );
                    })
                )}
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
    return (
        <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <IconButton onClick={() => { setView('list'); setEditingId(null); setFormData(getInitialFormData(user)); }} sx={{ color: '#6B7280', bgcolor: 'white', border: '1px solid #E8ECF1', width: 36, height: 36, mr: 1.5 }}><ChevronLeftIcon sx={{ fontSize: 20 }} /></IconButton>
                <Box sx={{ flexGrow: 1 }}>
                    <Typography sx={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', lineHeight: 1.2 }}>{isEditMode ? 'Edit Absen' : 'Absen Hari Ini'}</Typography>
                    <Typography sx={{ fontSize: 11, color: '#8B95A5', mt: 0.25 }}>{isEditMode ? 'Edit data absensi Anda' : 'Catat kehadiran Anda hari ini'}</Typography>
                </Box>
            </Box>
            {message.text && <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2, fontSize: 12 }}>{message.text}</Alert>}
            <form onSubmit={onSubmit}>
                {/* 1. Info Personil */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: BLUE }} /> 1. Info Personil</Typography>
                        <Grid container spacing={1.5}>
                            <Grid size={6}>
                                <TextField label="Tanggal" value={formData.tanggal} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Bulan" value={formData.bulan} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Tahun" value={formData.tahun} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} />
                            </Grid>
                            <Grid size={6}>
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
                                <TextField label="Nama Personil" value={formData.namaPersonil} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Role" value={formData.role} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                            </Grid>
                            <Grid size={6}>
                                <TextField label="Area" value={formData.area} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} placeholder={formData.userid ? '' : 'Pilih User ID dulu'} />
                            </Grid>
                            <Grid size={12}>
                                <TextField label="Alamat Lengkap" value={formData.alamat} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} multiline rows={2}
                                    placeholder="Terisi otomatis dari GPS"
                                    InputProps={{ endAdornment: gettingAlamat ? <CircularProgress size={14} sx={{ color: BLUE }} /> : null }} />
                            </Grid>
                        </Grid>
                    </CardContent>
                </Card>

                {/* 2. Status Kehadiran */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: GREEN }} /> 2. Status Kehadiran</Typography>
                        <FormControl component="fieldset" sx={{ mb: 2, width: '100%' }}>
                            <RadioGroup row value={formData.statusAbsenMasuk} onChange={(e) => handleStatusMasuk(e.target.value)}>
                                <FormControlLabel value="Absen In" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: GREEN } }} />} label={<Typography sx={{ fontSize: 12 }}>Absen In</Typography>} />
                                <FormControlLabel value="Izin" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: PURPLE } }} />} label={<Typography sx={{ fontSize: 12 }}>Izin</Typography>} />
                                <FormControlLabel value="Sakit" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: ORANGE } }} />} label={<Typography sx={{ fontSize: 12 }}>Sakit</Typography>} />
                            </RadioGroup>
                        </FormControl>
                        {formData.statusAbsenMasuk && (
                            <>
                                <TextField label="Jam Absen Masuk" value={formData.jamAbsenMasuk} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} InputProps={{ endAdornment: <AccessTimeIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                <TextField label="Lokasi (Lat, Long)" value={formData.tagLokasiMasuk} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} InputProps={{ endAdornment: gettingLocation.masuk ? <CircularProgress size={16} sx={{ color: BLUE }} /> : <MyLocationIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                <Upload field="fotoAbsenMasuk" label="Foto Absen Masuk" />
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* 3. Absen Pulang (HANYA jika Absen In) */}
                {formData.statusAbsenMasuk === 'Absen In' && (
                    <Card sx={cardStyle}>
                        <CardContent sx={{ p: 2.5 }}>
                            <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ORANGE }} /> 3. Absen Pulang</Typography>
                            <FormControl component="fieldset" sx={{ mb: 2, width: '100%' }}>
                                <RadioGroup row value={formData.statusAbsenPulang} onChange={(e) => handleStatusPulang(e.target.value)}>
                                    <FormControlLabel value="Absen Out" control={<Radio size="small" sx={{ color: '#D1D5DB', '&.Mui-checked': { color: GREEN } }} />} label={<Typography sx={{ fontSize: 12 }}>Absen Out</Typography>} />
                                </RadioGroup>
                            </FormControl>
                            {formData.statusAbsenPulang && (
                                <>
                                    <TextField label="Jam Absen Pulang" value={formData.jamAbsenPulang} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} InputProps={{ endAdornment: <AccessTimeIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                    <TextField label="Lokasi Pulang (Lat, Long)" value={formData.tagLokasiPulang} disabled size="small" fullWidth sx={tfDisabled} InputLabelProps={{ shrink: true }} InputProps={{ endAdornment: gettingLocation.pulang ? <CircularProgress size={16} sx={{ color: BLUE }} /> : <MyLocationIcon sx={{ color: BLUE, fontSize: 18 }} /> }} />
                                    <Upload field="fotoAbsenPulang" label="Foto Absen Pulang" />
                                </>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* 4. Remarks */}
                <Card sx={cardStyle}>
                    <CardContent sx={{ p: 2.5 }}>
                        <Typography sx={sectionTitleStyle}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#8B95A5' }} /> 4. Remarks (Catatan)</Typography>
                        <TextField label="Remarks" name="remarks" value={formData.remarks} onChange={handleChange} size="small" fullWidth multiline rows={3} placeholder="Tulis catatan jika ada..." sx={tfStyle} />
                    </CardContent>
                </Card>

                <Button type="submit" variant="contained" fullWidth disabled={loadingSubmit} sx={{ bgcolor: BLUE, '&:hover': { bgcolor: BLUE_DARK }, borderRadius: 2, textTransform: 'none', fontWeight: 700, fontSize: 14, py: 1.5, boxShadow: '0 4px 16px rgba(0,84,166,0.25)', mb: 2 }}>
                    {loadingSubmit ? <CircularProgress size={20} color="inherit" /> : null}
                    {loadingSubmit ? 'Watermark & Simpan...' : (isEditMode ? 'Update Absen' : 'Simpan Absen')}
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
