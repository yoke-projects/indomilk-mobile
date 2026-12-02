// src/components/AddUser.jsx
import React, { useState } from 'react';
import {
    Container,
    Paper,
    TextField,
    Button,
    MenuItem,
    Typography,
    Box,
    Alert,
    CircularProgress
} from '@mui/material';
import PersonAddAltIcon from '@mui/icons-material/PersonAddAlt';
import { db } from '../firebase';
import { ref, push, set } from 'firebase/database';

const regions = ['West Java', 'Central Java', 'East Java'];
const areas = ['Bandung', 'Bekasi', 'Jakarta', 'Semarang', 'Surabaya'];
const roles = ['MD', 'TEAMLEADER', 'SPG'];

export default function AddUser() {
    const [formData, setFormData] = useState({
        region: '',
        area: '',
        uid: '',
        nama: '',
        role: '',
        password: ''
    });

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage({ type: '', text: '' });

        console.log("🔵 Memulai proses simpan data...");
        console.log("📦 Data yang akan disimpan:", formData);

        try {
            // Membuat referensi baru di node 'data_personil'
            const newPersonilRef = push(ref(db, 'data_personil'));
            console.log("📍 Reference dibuat:", newPersonilRef.toString());

            const dataToSave = {
                ...formData,
                createdAt: new Date().toISOString(),
            };

            await set(newPersonilRef, dataToSave);
            console.log("✅ Data berhasil disimpan ke Firebase!");

            setMessage({ type: 'success', text: 'Data personil berhasil ditambahkan!' });
            setFormData({ region: '', area: '', uid: '', nama: '', role: '', password: '' }); // Reset form
        } catch (error) {
            console.error("❌ Error saat menyimpan:", error);
            console.error("📋 Detail error:", error.code, error.message);
            setMessage({
                type: 'error',
                text: `Gagal: ${error.message || 'Silakan coba lagi.'}`
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Container maxWidth="sm">
            <Paper
                sx={{
                    p: { xs: 3, sm: 4 },
                    borderRadius: 4,
                    boxShadow: '0 4px 20px rgba(0, 84, 166, 0.08)',
                }}
            >
                {/* Header Form */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
                    <PersonAddAltIcon sx={{ fontSize: 40, color: '#0054A6', mr: 1 }} />
                    <Typography
                        variant="h5"
                        sx={{ fontWeight: 700, color: '#0054A6' }}
                    >
                        Tambah Data Personil
                    </Typography>
                </Box>

                {/* Alert Notifikasi */}
                {message.text && (
                    <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2 }}>
                        {message.text}
                    </Alert>
                )}

                {/* Form Input */}
                <Box component="form" onSubmit={handleSubmit}>
                    <TextField
                        select
                        fullWidth
                        label="Region"
                        name="region"
                        value={formData.region}
                        onChange={handleChange}
                        required
                        sx={{ mb: 2 }}
                    >
                        {regions.map((option) => (
                            <MenuItem key={option} value={option}>{option}</MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        select
                        fullWidth
                        label="Area"
                        name="area"
                        value={formData.area}
                        onChange={handleChange}
                        required
                        sx={{ mb: 2 }}
                    >
                        {areas.map((option) => (
                            <MenuItem key={option} value={option}>{option}</MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        fullWidth
                        label="UID (ID Personil)"
                        name="uid"
                        value={formData.uid}
                        onChange={handleChange}
                        required
                        sx={{ mb: 2 }}
                    />

                    <TextField
                        fullWidth
                        label="Nama Personil"
                        name="nama"
                        value={formData.nama}
                        onChange={handleChange}
                        required
                        sx={{ mb: 2 }}
                    />

                    <TextField
                        select
                        fullWidth
                        label="Role"
                        name="role"
                        value={formData.role}
                        onChange={handleChange}
                        required
                        sx={{ mb: 2 }}
                    >
                        {roles.map((option) => (
                            <MenuItem key={option} value={option}>{option}</MenuItem>
                        ))}
                    </TextField>

                    <TextField
                        fullWidth
                        label="Password Login"
                        name="password"
                        type="password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                        sx={{ mb: 2 }}
                    />

                    <Button
                        type="submit"
                        variant="contained"
                        fullWidth
                        size="large"
                        disabled={loading}
                        sx={{
                            mt: 2,
                            bgcolor: '#0054A6',
                            '&:hover': { bgcolor: '#003d7a' },
                            boxShadow: '0 4px 12px rgba(0, 84, 166, 0.3)',
                            borderRadius: 2,
                            textTransform: 'none',
                            fontWeight: 600,
                            py: 1.5,
                        }}
                    >
                        {loading ? <CircularProgress size={24} color="inherit" /> : 'Simpan Data'}
                    </Button>
                </Box>
            </Paper>
        </Container>
    );
}