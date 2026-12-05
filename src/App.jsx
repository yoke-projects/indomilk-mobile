// src/App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';
import { AuthProvider } from './context/AuthContext';
import Login from './components/Login';
import AddUser from './components/AddUser';
import InputPO from './components/InputPO';
import InputKirim from './components/InputKirim';
import Kompensasi from './components/Kompensasi';
import InputPOSM from './components/InputPOSM';
import InputAbsen from './components/InputAbsen';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import ServiceLevel from './components/ServiceLevel';

const indomilkTheme = createTheme({
    palette: { primary: { main: '#0054A6' }, secondary: { main: '#4CAF50' }, background: { default: '#F5F7FA' } },
    typography: { fontFamily: '"Inter","Roboto","Helvetica","Arial",sans-serif' },
    components: {
        MuiPaper: { styleOverrides: { root: { borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.06)' } } },
        MuiButton: { styleOverrides: { root: { borderRadius: 12, textTransform: 'none', fontWeight: 600 } } },
        MuiTextField: { styleOverrides: { root: { '& .MuiOutlinedInput-root': { borderRadius: 12 } } } },
    },
});

function App() {
    return (
        <ThemeProvider theme={indomilkTheme}>
            <CssBaseline />
            <AuthProvider>
                <BrowserRouter>
                    <Routes>
                        <Route path="/login" element={<Login />} />
                        <Route path="/add-user" element={<ProtectedRoute><Layout><AddUser /></Layout></ProtectedRoute>} />
                        <Route path="/input-po" element={<ProtectedRoute><Layout><InputPO /></Layout></ProtectedRoute>} />
                        <Route path="/input-kirim" element={<ProtectedRoute><Layout><InputKirim /></Layout></ProtectedRoute>} />
                        <Route path="/kompensasi" element={<ProtectedRoute><Layout><Kompensasi /></Layout></ProtectedRoute>} />
                        <Route path="/input-posm" element={<ProtectedRoute><Layout><InputPOSM /></Layout></ProtectedRoute>} />
                        <Route path="/input-absen" element={<ProtectedRoute><Layout><InputAbsen /></Layout></ProtectedRoute>} />
                        <Route path="/" element={<Navigate to="/input-absen" replace />} />
                        <Route path="*" element={<Navigate to="/input-po" replace />} />
                        <Route path="/service-level" element={<ProtectedRoute><Layout><ServiceLevel /></Layout></ProtectedRoute>
} />
                    </Routes>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;