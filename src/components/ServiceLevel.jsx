// src/components/ServiceLevel.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    Box, Typography, Button, TextField, Paper, IconButton,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Chip, CircularProgress, Alert, Grid, InputAdornment, Dialog,
    DialogTitle, DialogContent, DialogActions, LinearProgress, Tooltip,
    Pagination, Select, MenuItem, FormControl, Collapse
} from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import ErrorIcon from '@mui/icons-material/Error';
import PackageIcon from '@mui/icons-material/Inventory';
import BarChartIcon from '@mui/icons-material/BarChart';
import SearchIcon from '@mui/icons-material/Search';
import FilterListIcon from '@mui/icons-material/FilterList';
import ClearIcon from '@mui/icons-material/Clear';
import DownloadIcon from '@mui/icons-material/Download';
import VisibilityIcon from '@mui/icons-material/Visibility';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import { ref, onValue } from 'firebase/database';
import { db } from '../firebase';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { useAuth } from '../context/AuthContext';
import {
    PO_KIRIM_COLUMNS,
    calculateAllTotalsKirim,
    formatTanggal,
    hitungServiceLevel,
    getStatusTerkirim
} from '../utils/poKirimColumns';

const ROWS_PER_PAGE = 25;

export default function ServiceLevel() {
    const { user } = useAuth();
    const [poData, setPoData] = useState([]);
    const [kirimData, setKirimData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [filterOpen, setFilterOpen] = useState(true);
    const [filterDraft, setFilterDraft] = useState({
        nomorPO: '', namaKantin: '', namaSekolah: '', area: '',
        bulan: '', tahun: '', statusSL: '', tanggalDari: '', tanggalSampai: ''
    });
    const [activeFilter, setActiveFilter] = useState({
        nomorPO: '', namaKantin: '', namaSekolah: '', area: '',
        bulan: '', tahun: '', statusSL: '', tanggalDari: '', tanggalSampai: ''
    });
    const [detailOpen, setDetailOpen] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);

    /* ================= FETCH DATA ================= */
    useEffect(() => {
        setLoading(true);
        setError('');

        const poRef = ref(db, 'po_data');
        const unsubPo = onValue(poRef, (snapshot) => {
            const data = snapshot.val();
            setPoData(data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : []);
        }, (err) => {
            console.error(err);
            setError('Gagal memuat data PO.');
        });

        const kirimRef = ref(db, 'po_kirim_data');
        const unsubKirim = onValue(kirimRef, (snapshot) => {
            const data = snapshot.val();
            setKirimData(data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : []);
            setLoading(false);
        }, (err) => {
            console.error(err);
            setError('Gagal memuat data Kirim.');
            setLoading(false);
        });

        return () => { unsubPo(); unsubKirim(); };
    }, []);

    /* ================= JOIN DATA & HITUNG SL ================= */
    const joinedData = useMemo(() => {
        const userArea = user?.area;
        const filteredPO = poData.filter(p => !userArea || p.area === userArea);

        const kirimMap = {};
        kirimData.forEach(k => { if (k.poDataId) kirimMap[k.poDataId] = k; });

        return filteredPO
            .map(po => {
                const kirim = kirimMap[po.id];
                const orderTotals = calculateAllTotalsKirim(po);
                const kirimTotals = kirim ? calculateAllTotalsKirim(kirim) : { totalUHT: 0, totalBotolCair: 0, totalYogurt: 0, totalQty: 0 };

                const slUHT = hitungServiceLevel(orderTotals.totalUHT, kirimTotals.totalUHT);
                const slBotol = hitungServiceLevel(orderTotals.totalBotolCair, kirimTotals.totalBotolCair);
                const slYogurt = hitungServiceLevel(orderTotals.totalYogurt, kirimTotals.totalYogurt);
                const slOverall = hitungServiceLevel(orderTotals.totalQty, kirimTotals.totalQty);
                const statusInfo = getStatusTerkirim(slOverall);

                return {
                    ...po,
                    kirimId: kirim?.id || null,
                    tanggalPODatang: kirim?.tanggalPODatang || null,
                    tglFakturTerbit: kirim?.tglFakturTerbit || null,
                    nominalInvoice: kirim?.nominalInvoice || 0,
                    orderTotals,
                    kirimTotals,
                    slUHT, slBotol, slYogurt, slOverall,
                    statusSL: statusInfo.label,
                    statusColor: statusInfo.color,
                    statusBg: statusInfo.bg,
                    hasKirim: !!kirim,
                };
            })
            .filter(p => p.hasKirim)
            .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
    }, [poData, kirimData, user?.area]);

    /* ================= FILTER ================= */
    const handleFilterChange = (field, value) => {
        setFilterDraft(prev => ({ ...prev, [field]: value }));
    };

    const handleApplyFilter = () => {
        setActiveFilter({ ...filterDraft });
        setPage(1);
    };

    const handleResetFilter = () => {
        setFilterDraft({
            nomorPO: '', namaKantin: '', namaSekolah: '', area: '',
            bulan: '', tahun: '', statusSL: '', tanggalDari: '', tanggalSampai: ''
        });
        setActiveFilter({
            nomorPO: '', namaKantin: '', namaSekolah: '', area: '',
            bulan: '', tahun: '', statusSL: '', tanggalDari: '', tanggalSampai: ''
        });
        setPage(1);
    };

    const activeFilterCount = useMemo(() =>
        Object.values(activeFilter).filter(v => v !== '' && v !== null && v !== undefined).length,
        [activeFilter]
    );

    const filteredData = useMemo(() => {
        return joinedData.filter(p => {
            const f = activeFilter;
            if (f.nomorPO && !(p.nomorPO || '').toLowerCase().includes(f.nomorPO.toLowerCase())) return false;
            if (f.namaKantin && !(p.namaKantin || '').toLowerCase().includes(f.namaKantin.toLowerCase())) return false;
            if (f.namaSekolah && !(p.namaSekolah || '').toLowerCase().includes(f.namaSekolah.toLowerCase())) return false;
            if (f.area && !(p.area || '').toLowerCase().includes(f.area.toLowerCase())) return false;
            if (f.bulan && p.bulan !== f.bulan) return false;
            if (f.tahun && String(p.tahun) !== String(f.tahun)) return false;
            if (f.statusSL && p.statusSL !== f.statusSL) return false;
            return true;
        });
    }, [joinedData, activeFilter]);

    const totalPages = Math.ceil(filteredData.length / ROWS_PER_PAGE) || 1;
    const paginatedData = filteredData.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);

    /* ================= STATS ================= */
    const stats = useMemo(() => {
        const total = filteredData.length;
        const avgSL = total > 0 ? Math.round(filteredData.reduce((sum, p) => sum + p.slOverall, 0) / total) : 0;
        const excellent = filteredData.filter(p => p.slOverall >= 95).length;
        const good = filteredData.filter(p => p.slOverall >= 80 && p.slOverall < 95).length;
        const warning = filteredData.filter(p => p.slOverall >= 60 && p.slOverall < 80).length;
        const critical = filteredData.filter(p => p.slOverall < 60).length;
        const totalOrderQty = filteredData.reduce((sum, p) => sum + (p.orderTotals.totalQty || 0), 0);
        const totalKirimQty = filteredData.reduce((sum, p) => sum + (p.kirimTotals.totalQty || 0), 0);
        return { total, avgSL, excellent, good, warning, critical, totalOrderQty, totalKirimQty };
    }, [filteredData]);

    /* ================= EXPORT EXCEL ================= */
    const handleExport = () => {
        if (filteredData.length === 0) {
            alert('Tidak ada data untuk di-export.');
            return;
        }
        const exportData = filteredData.map(p => ({
            'Nomor PO': p.nomorPO || '-',
            'Tanggal': formatTanggal(p.tanggal),
            'Bulan': p.bulan || '-',
            'Tahun': p.tahun || '-',
            'Area': p.area || '-',
            'Nama Sekolah': p.namaSekolah || '-',
            'Nama Kantin': p.namaKantin || '-',
            'Nama Personil': p.namaPersonil || '-',
            'Qty Order UHT': p.orderTotals.totalUHT || 0,
            'Qty Order Botol': p.orderTotals.totalBotolCair || 0,
            'Qty Order Yogurt': p.orderTotals.totalYogurt || 0,
            'Qty Order Total': p.orderTotals.totalQty || 0,
            'Qty Terkirim UHT': p.kirimTotals.totalUHT || 0,
            'Qty Terkirim Botol': p.kirimTotals.totalBotolCair || 0,
            'Qty Terkirim Yogurt': p.kirimTotals.totalYogurt || 0,
            'Qty Terkirim Total': p.kirimTotals.totalQty || 0,
            'SL UHT (%)': p.slUHT,
            'SL Botol (%)': p.slBotol,
            'SL Yogurt (%)': p.slYogurt,
            'SL Overall (%)': p.slOverall,
            'Status': p.statusSL,
            'Tanggal PO Datang': p.tanggalPODatang ? formatTanggal(p.tanggalPODatang) : '-',
            'Nominal Invoice': p.nominalInvoice || 0,
        }));

        const ws = XLSX.utils.json_to_sheet(exportData);
        ws['!cols'] = Object.keys(exportData[0]).map(() => ({ wch: 15 }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Service Level');
        saveAs(
            new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/octet-stream' }),
            `Service_Level_${new Date().toISOString().split('T')[0]}.xlsx`
        );
    };

    /* ================= RENDER HELPERS ================= */
    const renderSLChip = (sl, size = 'small') => {
        const info = getStatusTerkirim(sl);
        return (
            <Chip
                label={`${sl}%`}
                size={size}
                sx={{
                    height: size === 'small' ? 22 : 28,
                    fontSize: size === 'small' ? '0.7rem' : '0.8rem',
                    fontWeight: 700,
                    borderRadius: 999,
                    bgcolor: info.bg,
                    color: info.color,
                    border: `1px solid ${info.color}30`,
                }}
            />
        );
    };

    const renderSLBar = (sl) => {
        const info = getStatusTerkirim(sl);
        return (
            <Box sx={{ width: '100%', minWidth: 80 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, color: info.color }}>{sl}%</Typography>
                    <Typography sx={{ fontSize: '0.65rem', color: '#9ca3af' }}>{info.label}</Typography>
                </Box>
                <LinearProgress
                    variant="determinate"
                    value={sl}
                    sx={{
                        height: 6,
                        borderRadius: 3,
                        bgcolor: '#f3f4f6',
                        '& .MuiLinearProgress-bar': { bgcolor: info.color, borderRadius: 3 }
                    }}
                />
            </Box>
        );
    };

    const fieldStyle = {
        '& .MuiInputBase-root': { fontSize: '0.82rem', borderRadius: 999, bgcolor: 'background.paper' }
    };

    /* ================= TAMPILAN ================= */
    return (
        <Box sx={{ width: '100%', maxWidth: '100%' }}>
            {/* Breadcrumb */}
            <Box sx={{ mb: 2 }}>
                <Typography sx={{ fontSize: '0.78rem', color: '#6b7280' }}>
                    Home &gt; <span style={{ color: '#111827', fontWeight: 500 }}>Service Level</span>
                </Typography>
            </Box>

            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5, flexWrap: 'wrap', gap: 1.5 }}>
                <Box>
                    <Typography variant="h4" sx={{ color: '#111827', display: 'flex', alignItems: 'center', gap: 1 }}>
                        <TrendingUpIcon sx={{ fontSize: 28, color: '#3b82f6' }} /> Service Level
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#6b7280', mt: 0.5 }}>
                        Monitoring persentase pemenuhan order PO area {user?.area || '-'}
                    </Typography>
                </Box>
            </Box>

            {/* Stats Cards */}
            <Grid container spacing={2} sx={{ mb: 2.5 }}>
                {[
                    { label: 'Total PO Terkirim', value: stats.total, color: '#3b82f6', icon: PackageIcon, desc: `${stats.totalOrderQty.toLocaleString('id-ID')} qty order` },
                    { label: 'Rata-rata SL', value: `${stats.avgSL}%`, color: stats.avgSL >= 80 ? '#10b981' : stats.avgSL >= 60 ? '#f59e0b' : '#ef4444', icon: BarChartIcon, desc: `${stats.totalKirimQty.toLocaleString('id-ID')} qty terkirim` },
                    { label: 'Excellent (≥95%)', value: stats.excellent, color: '#10b981', icon: CheckCircleIcon, desc: `${stats.good} Good (80-94%)` },
                    { label: 'Warning (60-79%)', value: stats.warning, color: '#f59e0b', icon: WarningIcon, desc: `${stats.critical} Critical (<60%)` },
                ].map((card) => {
                    const Icon = card.icon;
                    return (
                        <Grid size={{ xs: 6, sm: 6, md: 3 }} key={card.label}>
                            <Paper sx={{ p: 2, position: 'relative', overflow: 'hidden', width: '100%', border: '1px solid #e5e7eb', borderRadius: 2 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography sx={{ fontSize: '0.68rem', fontWeight: 500, color: '#6b7280', mb: 0.4 }}>{card.label}</Typography>
                                        <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: card.color, lineHeight: 1, letterSpacing: '-0.02em' }}>{card.value}</Typography>
                                        <Typography sx={{ fontSize: '0.62rem', color: '#9ca3af', mt: 0.5 }}>{card.desc}</Typography>
                                    </Box>
                                    <Box sx={{ width: 40, height: 40, borderRadius: 2, flexShrink: 0, background: `${card.color}10`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Icon sx={{ fontSize: 20, color: card.color }} />
                                    </Box>
                                </Box>
                            </Paper>
                        </Grid>
                    );
                })}
            </Grid>

            {/* Filter & Actions */}
            <Paper sx={{ p: 3, mb: 2, bgcolor: 'white', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<DownloadIcon sx={{ fontSize: 15 }} />}
                        onClick={handleExport}
                        disabled={filteredData.length === 0}
                        sx={{ borderColor: '#10b981', color: '#10b981', bgcolor: 'rgba(16,185,129,0.04)', '&:hover': { bgcolor: 'rgba(16,185,129,0.08)' }, borderRadius: 999, px: 2 }}
                    >
                        Export Excel
                    </Button>
                </Box>

                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5, alignItems: 'center' }}>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<FilterListIcon sx={{ fontSize: 15 }} />}
                        endIcon={filterOpen ? <ChevronRightIcon sx={{ fontSize: 14, transform: 'rotate(-90deg)' }} /> : <ChevronRightIcon sx={{ fontSize: 14, transform: 'rotate(90deg)' }} />}
                        onClick={() => setFilterOpen(!filterOpen)}
                        sx={{ borderColor: '#3b82f6', color: '#3b82f6', bgcolor: 'rgba(59,130,246,0.04)', borderRadius: 999, px: 2 }}
                    >
                        Filter {activeFilterCount > 0 && `(${activeFilterCount})`}
                    </Button>
                </Box>

                {activeFilterCount > 0 && (
                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.5 }}>
                        {Object.entries(activeFilter).map(([key, value]) => {
                            if (value === '' || value === null || value === undefined) return null;
                            const labelMap = {
                                nomorPO: 'No. PO', namaKantin: 'Kantin', namaSekolah: 'Sekolah',
                                area: 'Area', bulan: 'Bulan', tahun: 'Tahun', statusSL: 'Status SL',
                                tanggalDari: 'Dari', tanggalSampai: 'Sampai'
                            };
                            return (
                                <Chip
                                    key={key}
                                    label={`${labelMap[key] || key}: ${value}`}
                                    size="small"
                                    onDelete={() => handleFilterChange(key, '')}
                                    sx={{ bgcolor: 'rgba(59,130,246,0.08)', color: '#3b82f6', fontWeight: 500, fontSize: '0.72rem', height: 26, borderRadius: 999, border: '1px solid rgba(59,130,246,0.2)' }}
                                />
                            );
                        })}
                    </Box>
                )}

                <Collapse in={filterOpen}>
                    <Box sx={{ pt: 2, borderTop: '1px solid', borderColor: 'divider', mt: 1 }}>
                        <Grid container spacing={1.5}>
                            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                <TextField fullWidth size="small" placeholder="Nomor PO" value={filterDraft.nomorPO} onChange={(e) => handleFilterChange('nomorPO', e.target.value)} sx={fieldStyle} />
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                <TextField fullWidth size="small" placeholder="Nama Kantin" value={filterDraft.namaKantin} onChange={(e) => handleFilterChange('namaKantin', e.target.value)} sx={fieldStyle} />
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                <TextField fullWidth size="small" placeholder="Nama Sekolah" value={filterDraft.namaSekolah} onChange={(e) => handleFilterChange('namaSekolah', e.target.value)} sx={fieldStyle} />
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                <FormControl fullWidth size="small">
                                    <Select value={filterDraft.statusSL} onChange={(e) => handleFilterChange('statusSL', e.target.value)} displayEmpty sx={{ fontSize: '0.82rem', borderRadius: 999 }}>
                                        <MenuItem value="" disabled>Status Service Level</MenuItem>
                                        <MenuItem value="Excellent">Excellent (≥95%)</MenuItem>
                                        <MenuItem value="Good">Good (80-94%)</MenuItem>
                                        <MenuItem value="Warning">Warning (60-79%)</MenuItem>
                                        <MenuItem value="Critical">Critical (&lt;60%)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                <FormControl fullWidth size="small">
                                    <Select value={filterDraft.bulan} onChange={(e) => handleFilterChange('bulan', e.target.value)} displayEmpty sx={{ fontSize: '0.82rem', borderRadius: 999 }}>
                                        <MenuItem value="" disabled>Bulan</MenuItem>
                                        {['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'].map(m => (
                                            <MenuItem key={m} value={m}>{m}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                <FormControl fullWidth size="small">
                                    <Select value={filterDraft.tahun} onChange={(e) => handleFilterChange('tahun', e.target.value)} displayEmpty sx={{ fontSize: '0.82rem', borderRadius: 999 }}>
                                        <MenuItem value="" disabled>Tahun</MenuItem>
                                        {[2024, 2025, 2026, 2027].map(y => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid size={12}>
                                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 1 }}>
                                    <Button variant="outlined" size="small" startIcon={<ClearIcon sx={{ fontSize: 14 }} />} onClick={handleResetFilter} sx={{ borderColor: '#ef4444', color: '#ef4444', borderRadius: 999 }}>
                                        Reset
                                    </Button>
                                    <Button variant="contained" size="small" startIcon={<CheckCircleIcon sx={{ fontSize: 14 }} />} onClick={handleApplyFilter} sx={{ bgcolor: '#3b82f6', '&:hover': { bgcolor: '#2563eb' }, borderRadius: 999, px: 2.5 }}>
                                        Terapkan Filter
                                    </Button>
                                </Box>
                            </Grid>
                        </Grid>
                    </Box>
                </Collapse>
            </Paper>

            {/* Table */}
            <Paper sx={{ overflow: 'hidden', width: '100%', border: '1px solid #e5e7eb', borderRadius: 2, bgcolor: 'white' }}>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                        <CircularProgress size={32} sx={{ color: '#3b82f6' }} />
                    </Box>
                ) : error ? (
                    <Alert severity="error" sx={{ m: 2 }}>{error}</Alert>
                ) : (
                    <>
                        <TableContainer sx={{ maxHeight: 'calc(100vh - 420px)', overflowX: 'auto', overflowY: 'auto' }}>
                            <Table stickyHeader size="small" sx={{ width: '100%', tableLayout: 'auto', '& .MuiTableCell-root': { fontSize: '0.75rem', padding: '10px 14px', whiteSpace: 'nowrap', borderBottom: '1px solid #e5e7eb' } }}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', position: 'sticky', left: 0, zIndex: 4, minWidth: 50, textAlign: 'center' }}>No</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 130 }}>Nomor PO</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 100 }}>Tanggal</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 150 }}>Sekolah</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 150 }}>Kantin</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 80, textAlign: 'center' }}>Qty Order</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 80, textAlign: 'center' }}>Qty Kirim</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 150 }}>Service Level</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', minWidth: 100, textAlign: 'center' }}>Status</TableCell>
                                        <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', color: '#374151', textAlign: 'center', position: 'sticky', right: 0, zIndex: 4, minWidth: 70 }}>Aksi</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {paginatedData.length > 0 ? paginatedData.map((p, idx) => (
                                        <TableRow key={p.id} hover sx={{ '&:hover': { bgcolor: '#f9fafb' } }}>
                                            <TableCell sx={{ position: 'sticky', left: 0, zIndex: 2, background: 'white', fontWeight: 600, color: '#6b7280', textAlign: 'center' }}>
                                                {(page - 1) * ROWS_PER_PAGE + idx + 1}
                                            </TableCell>
                                            <TableCell>
                                                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#3b82f6' }}>{p.nomorPO || '-'}</Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography sx={{ fontSize: '0.75rem' }}>{formatTanggal(p.tanggal)}</Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Tooltip title={p.namaSekolah || '-'} arrow>
                                                    <Typography sx={{ fontSize: '0.75rem', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {p.namaSekolah || '-'}
                                                    </Typography>
                                                </Tooltip>
                                            </TableCell>
                                            <TableCell>
                                                <Tooltip title={p.namaKantin || '-'} arrow>
                                                    <Typography sx={{ fontSize: '0.75rem', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {p.namaKantin || '-'}
                                                    </Typography>
                                                </Tooltip>
                                            </TableCell>
                                            <TableCell align="center">
                                                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#374151' }}>
                                                    {p.orderTotals.totalQty || 0}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="center">
                                                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: p.kirimTotals.totalQty >= p.orderTotals.totalQty ? '#10b981' : '#f59e0b' }}>
                                                    {p.kirimTotals.totalQty || 0}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                {renderSLBar(p.slOverall)}
                                            </TableCell>
                                            <TableCell align="center">
                                                <Chip
                                                    label={p.statusSL}
                                                    size="small"
                                                    sx={{
                                                        height: 22,
                                                        fontSize: '0.7rem',
                                                        fontWeight: 700,
                                                        borderRadius: 999,
                                                        bgcolor: p.statusBg,
                                                        color: p.statusColor,
                                                        border: `1px solid ${p.statusColor}30`,
                                                    }}
                                                />
                                            </TableCell>
                                            <TableCell align="center" sx={{ position: 'sticky', right: 0, zIndex: 2, background: 'white', padding: '6px' }}>
                                                <Tooltip title="Detail">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => { setSelectedRecord(p); setDetailOpen(true); }}
                                                        sx={{ color: '#3b82f6', padding: '4px' }}
                                                    >
                                                        <VisibilityIcon sx={{ fontSize: 16 }} />
                                                    </IconButton>
                                                </Tooltip>
                                            </TableCell>
                                        </TableRow>
                                    )) : (
                                        <TableRow>
                                            <TableCell colSpan={10} align="center" sx={{ py: 8, color: '#9ca3af', fontSize: '0.85rem' }}>
                                                Tidak ada data Service Level.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>

                        {/* Pagination */}
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.5, borderTop: '1px solid', borderColor: 'divider', flexWrap: 'wrap', gap: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
                                Menampilkan {filteredData.length === 0 ? 0 : (page - 1) * ROWS_PER_PAGE + 1}-{Math.min(page * ROWS_PER_PAGE, filteredData.length)} dari {filteredData.length} data
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <IconButton size="small" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                                    <ChevronLeftIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                                <Pagination count={totalPages} page={page} onChange={(e, v) => setPage(v)} size="small" color="primary" />
                                <IconButton size="small" disabled={page === totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                                    <ChevronRightIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                            </Box>
                        </Box>
                    </>
                )}
            </Paper>

            {/* Detail Dialog */}
            <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ bgcolor: '#3b82f6', color: 'white', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <TrendingUpIcon sx={{ fontSize: 20 }} /> Detail Service Level
                    </Box>
                    <IconButton size="small" onClick={() => setDetailOpen(false)} sx={{ color: 'white' }}>
                        <CloseIcon sx={{ fontSize: 20 }} />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers sx={{ p: 0, maxHeight: 600, overflow: 'auto' }}>
                    {selectedRecord && (
                        <Box sx={{ p: 2.5 }}>
                            {/* Header Info */}
                            <Box sx={{ mb: 3, p: 2, bgcolor: '#f9fafb', borderRadius: 2, border: '1px solid #e5e7eb' }}>
                                <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: '#111827', mb: 0.5 }}>{selectedRecord.nomorPO || '-'}</Typography>
                                <Typography sx={{ fontSize: '0.82rem', color: '#6b7280', mb: 1 }}>
                                    {selectedRecord.namaSekolah || '-'} | {selectedRecord.namaKantin || '-'}
                                </Typography>
                                <Grid container spacing={1.5}>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Typography sx={{ fontSize: '0.72rem', color: '#9ca3af' }}>Tanggal</Typography>
                                        <Typography sx={{ fontSize: '0.85rem', fontWeight: 500 }}>{formatTanggal(selectedRecord.tanggal)}</Typography>
                                    </Grid>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Typography sx={{ fontSize: '0.72rem', color: '#9ca3af' }}>Bulan / Tahun</Typography>
                                        <Typography sx={{ fontSize: '0.85rem', fontWeight: 500 }}>{selectedRecord.bulan || '-'} / {selectedRecord.tahun || '-'}</Typography>
                                    </Grid>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Typography sx={{ fontSize: '0.72rem', color: '#9ca3af' }}>Area</Typography>
                                        <Typography sx={{ fontSize: '0.85rem', fontWeight: 500 }}>{selectedRecord.area || '-'}</Typography>
                                    </Grid>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Typography sx={{ fontSize: '0.72rem', color: '#9ca3af' }}>Personil</Typography>
                                        <Typography sx={{ fontSize: '0.85rem', fontWeight: 500 }}>{selectedRecord.namaPersonil || '-'}</Typography>
                                    </Grid>
                                </Grid>
                            </Box>

                            {/* Overall SL */}
                            <Box sx={{ mb: 3, p: 2, bgcolor: selectedRecord.statusBg, borderRadius: 2, border: `1px solid ${selectedRecord.statusColor}30` }}>
                                <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: '#111827', mb: 1 }}>Service Level Overall</Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Typography sx={{ fontSize: '2.5rem', fontWeight: 800, color: selectedRecord.statusColor, lineHeight: 1 }}>
                                        {selectedRecord.slOverall}%
                                    </Typography>
                                    <Box sx={{ flex: 1 }}>
                                        <LinearProgress
                                            variant="determinate"
                                            value={selectedRecord.slOverall}
                                            sx={{
                                                height: 12,
                                                borderRadius: 6,
                                                bgcolor: 'rgba(255,255,255,0.5)',
                                                '& .MuiLinearProgress-bar': { bgcolor: selectedRecord.statusColor, borderRadius: 6 }
                                            }}
                                        />
                                        <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', mt: 0.5, fontWeight: 600 }}>
                                            Status: {selectedRecord.statusSL}
                                        </Typography>
                                    </Box>
                                </Box>
                                <Box sx={{ mt: 2, display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                                    <Box>
                                        <Typography sx={{ fontSize: '0.72rem', color: '#6b7280' }}>Total Order</Typography>
                                        <Typography sx={{ fontSize: '1.1rem', fontWeight: 700, color: '#374151' }}>{selectedRecord.orderTotals.totalQty || 0}</Typography>
                                    </Box>
                                    <Box>
                                        <Typography sx={{ fontSize: '0.72rem', color: '#6b7280' }}>Total Terkirim</Typography>
                                        <Typography sx={{ fontSize: '1.1rem', fontWeight: 700, color: selectedRecord.kirimTotals.totalQty >= selectedRecord.orderTotals.totalQty ? '#10b981' : '#f59e0b' }}>
                                            {selectedRecord.kirimTotals.totalQty || 0}
                                        </Typography>
                                    </Box>
                                    <Box>
                                        <Typography sx={{ fontSize: '0.72rem', color: '#6b7280' }}>Selisih</Typography>
                                        <Typography sx={{ fontSize: '1.1rem', fontWeight: 700, color: '#ef4444' }}>
                                            {(selectedRecord.orderTotals.totalQty || 0) - (selectedRecord.kirimTotals.totalQty || 0)}
                                        </Typography>
                                    </Box>
                                </Box>
                            </Box>

                            {/* Breakdown per Kategori */}
                            <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: '#3b82f6', mb: 1.5 }}>Breakdown per Kategori</Typography>
                            <Grid container spacing={2}>
                                {[
                                    { label: 'UHT', order: selectedRecord.orderTotals.totalUHT, kirim: selectedRecord.kirimTotals.totalUHT, sl: selectedRecord.slUHT },
                                    { label: 'Botol Cair', order: selectedRecord.orderTotals.totalBotolCair, kirim: selectedRecord.kirimTotals.totalBotolCair, sl: selectedRecord.slBotol },
                                    { label: 'Yogurt', order: selectedRecord.orderTotals.totalYogurt, kirim: selectedRecord.kirimTotals.totalYogurt, sl: selectedRecord.slYogurt },
                                ].map(cat => {
                                    const info = getStatusTerkirim(cat.sl);
                                    return (
                                        <Grid size={{ xs: 12, sm: 4 }} key={cat.label}>
                                            <Paper sx={{ p: 2, border: `1px solid ${info.color}30`, borderRadius: 2, bgcolor: info.bg }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                                    <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: '#111827' }}>{cat.label}</Typography>
                                                    <Chip label={`${cat.sl}%`} size="small" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700, bgcolor: info.color, color: 'white', borderRadius: 999 }} />
                                                </Box>
                                                <LinearProgress
                                                    variant="determinate"
                                                    value={cat.sl}
                                                    sx={{
                                                        height: 8,
                                                        borderRadius: 4,
                                                        bgcolor: 'rgba(255,255,255,0.5)',
                                                        mb: 1.5,
                                                        '& .MuiLinearProgress-bar': { bgcolor: info.color, borderRadius: 4 }
                                                    }}
                                                />
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <Box>
                                                        <Typography sx={{ fontSize: '0.68rem', color: '#6b7280' }}>Order</Typography>
                                                        <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, color: '#374151' }}>{cat.order}</Typography>
                                                    </Box>
                                                    <Box sx={{ textAlign: 'right' }}>
                                                        <Typography sx={{ fontSize: '0.68rem', color: '#6b7280' }}>Terkirim</Typography>
                                                        <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, color: cat.kirim >= cat.order ? '#10b981' : '#f59e0b' }}>
                                                            {cat.kirim}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </Paper>
                                        </Grid>
                                    );
                                })}
                            </Grid>

                            {/* Detail Item Level */}
                            <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: '#3b82f6', mb: 1.5, mt: 3 }}>Detail Item</Typography>
                            <TableContainer sx={{ border: '1px solid #e5e7eb', borderRadius: 2 }}>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem' }}>Produk</TableCell>
                                            <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', textAlign: 'center' }}>Order</TableCell>
                                            <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', textAlign: 'center' }}>Terkirim</TableCell>
                                            <TableCell sx={{ bgcolor: '#f9fafb', fontWeight: 600, fontSize: '0.78rem', textAlign: 'center' }}>SL</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {PO_KIRIM_COLUMNS.filter(c => ['uhtCokelat', 'uhtCokelatLess', 'uhtStroberi', 'uhtVanila', 'uhtFullCream', 'botolStroberi', 'botolCokelat', 'botolMelon', 'yogurtOriginal', 'yogurtBlueberry', 'yogurtStrawberry'].includes(c.key)).map(col => {
                                            const orderQty = Number(selectedRecord[col.key]) || 0;
                                            const kirimQty = Number(selectedRecord.kirimTotals[col.key] || selectedRecord[col.key + '_kirim']) || 0;
                                            const sl = hitungServiceLevel(orderQty, kirimQty);
                                            const info = getStatusTerkirim(sl);
                                            return (
                                                <TableRow key={col.key}>
                                                    <TableCell sx={{ fontSize: '0.75rem', fontWeight: 500 }}>{col.label}</TableCell>
                                                    <TableCell align="center" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>{orderQty}</TableCell>
                                                    <TableCell align="center" sx={{ fontSize: '0.75rem', fontWeight: 600, color: kirimQty >= orderQty ? '#10b981' : '#f59e0b' }}>{kirimQty}</TableCell>
                                                    <TableCell align="center">
                                                        <Chip label={`${sl}%`} size="small" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, bgcolor: info.bg, color: info.color, borderRadius: 999 }} />
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 1.5, bgcolor: '#f9fafb' }}>
                    <Button variant="contained" onClick={() => setDetailOpen(false)} sx={{ bgcolor: '#3b82f6', '&:hover': { bgcolor: '#2563eb' }, borderRadius: 999 }}>
                        Tutup
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Image Preview Dialog */}
            <Dialog open={!!imagePreview} onClose={() => setImagePreview(null)} maxWidth="lg">
                <IconButton onClick={() => setImagePreview(null)} sx={{ position: 'absolute', right: 8, top: 8, bgcolor: 'rgba(0,0,0,0.5)', color: 'white', zIndex: 1 }}>
                    <CloseIcon sx={{ fontSize: 20 }} />
                </IconButton>
                <Box component="img" src={imagePreview} sx={{ display: 'block', maxWidth: '90vw', maxHeight: '90vh' }} />
            </Dialog>
        </Box>
    );
}