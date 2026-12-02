// src/components/Login.jsx
import React, { useState } from 'react';
import {
    Container, Paper, TextField, Button, Typography, Box,
    Alert, CircularProgress, InputAdornment, IconButton
} from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';
import BadgeIcon from '@mui/icons-material/Badge';
import LockIcon from '@mui/icons-material/Lock';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { db } from '../firebase';
import { ref, query, orderByChild, equalTo, get } from 'firebase/database';
import { useAuth } from '../context/AuthContext';

export default function Login() {
    const [uid, setUid] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const { login } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage({ type: '', text: '' });

        console.log("?? Mencoba login dengan UID:", uid);

        try {
            // Cari personil berdasarkan UID
            const personilRef = ref(db, 'data_personil');
            const q = query(personilRef, orderByChild('uid'), equalTo(uid.trim()));
            const snapshot = await get(q);

            if (!snapshot.exists()) {
                setMessage({ type: 'error', text: 'UID tidak ditemukan. Periksa kembali ID Anda.' });
                setLoading(false);
                return;
            }

            // Ambil data user (Firebase return object dengan key unik)
            const users = snapshot.val();
            const userKey = Object.keys(users)[0];
            const userData = users[userKey];

            console.log("? User ditemukan:", userData);

            // Validasi password
            if (userData.password !== password) {
                setMessage({ type: 'error', text: 'Password salah. Silakan coba lagi.' });
                setLoading(false);
                return;
            }

            // Login berhasil - simpan data user (tanpa password)
            const { password: _, ...safeUserData } = userData;
            login({ id: userKey, ...safeUserData });

            console.log("? Login berhasil!");
            setMessage({ type: 'success', text: 'Login berhasil! Mengalihkan...' });

            // Redirect setelah 1 detik
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        } catch (error) {
            console.error("? Login error:", error);
            setMessage({
                type: 'error',
                text: `Gagal login: ${error.message || 'Silakan coba lagi.'}`
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box sx={{
            bgcolor: '#F0F4F8',
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            py: 4,
            px: 2,
        }}>
            <Container maxWidth="xs">
                <Paper sx={{ p: 4, borderRadius: 4, boxShadow: '0 4px 20px rgba(0, 84, 166, 0.08)' }}>
                    {/* Logo / Header */}
                    <Box sx={{ textAlign: 'center', mb: 3 }}>
                        <Box sx={{
                            width: 70, height: 70, borderRadius: '50%',
                            bgcolor: '#0054A6', display: 'flex',
                            alignItems: 'center', justifyContent: 'center',
                            mx: 'auto', mb: 2,
                            boxShadow: '0 4px 12px rgba(0, 84, 166, 0.3)',
                        }}>
                            <LoginIcon sx={{ fontSize: 36, color: 'white' }} />
                        </Box>
                        <Typography variant="h4" sx={{ fontWeight: 700, color: '#0054A6' }}>
                            Indomilk
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            Survey & Sell Out System
                        </Typography>
                    </Box>

                    {message.text && (
                        <Alert severity={message.type} sx={{ mb: 2, borderRadius: 2 }}>
                            {message.text}
                        </Alert>
                    )}

                    <Box component="form" onSubmit={handleSubmit}>
                        <TextField
                            fullWidth
                            label="UID (ID Personil)"
                            placeholder="Masukkan ID Anda"
                            value={uid}
                            onChange={(e) => setUid(e.target.value)}
                            required
                            sx={{ mb: 2 }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <BadgeIcon sx={{ color: '#0054A6' }} />
                                    </InputAdornment>
                                ),
                            }}
                        />

                        <TextField
                            fullWidth
                            label="Password"
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Masukkan password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            sx={{ mb: 2 }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <LockIcon sx={{ color: '#0054A6' }} />
                                    </InputAdornment>
                                ),
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton
                                            onClick={() => setShowPassword(!showPassword)}
                                            edge="end"
                                            size="small"
                                        >
                                            {showPassword ? <VisibilityOff /> : <Visibility />}
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            }}
                        />

                        <Button
                            type="submit"
                            variant="contained"
                            fullWidth
                            size="large"
                            disabled={loading}
                            sx={{
                                mt: 1,
                                bgcolor: '#0054A6',
                                '&:hover': { bgcolor: '#003d7a' },
                                boxShadow: '0 4px 12px rgba(0, 84, 166, 0.3)',
                                borderRadius: 2,
                                textTransform: 'none',
                                fontWeight: 600,
                                py: 1.5,
                            }}
                        >
                            {loading ? <CircularProgress size={24} color="inherit" /> : 'Masuk'}
                        </Button>
                    </Box>

                    <Typography
                        variant="caption"
                        display="block"
                        sx={{ mt: 3, color: 'text.secondary', textAlign: 'center' }}
                    >
                        © 2026 Indomilk Survey App
                    </Typography>
                </Paper>
            </Container>
        </Box>
    );
}