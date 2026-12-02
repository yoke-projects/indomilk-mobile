// src/App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';
import { AuthProvider } from './context/AuthContext';
import Login from './components/Login';
import AddUser from './components/AddUser';
import InputPO from './components/InputPO';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

const indomilkTheme = createTheme({
    palette: {
        primary: { main: '#0054A6' },
        secondary: { main: '#4CAF50' },
        background: { default: '#F0F4F8' },
    },
    typography: {
        fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    },
    components: {
        MuiPaper: {
            styleOverrides: {
                root: { borderRadius: 16, boxShadow: '0 4px 20px rgba(0, 84, 166, 0.08)' },
            },
        },
        MuiButton: {
            styleOverrides: {
                root: { borderRadius: 8, textTransform: 'none', fontWeight: 600 },
            },
        },
        MuiTextField: {
            styleOverrides: {
                root: {
                    '& .MuiOutlinedInput-root': { borderRadius: 8 },
                },
            },
        },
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

                        {/* Menu Add User */}
                        <Route
                            path="/add-user"
                            element={
                                <ProtectedRoute>
                                    <Layout>
                                        <AddUser />
                                    </Layout>
                                </ProtectedRoute>
                            }
                        />

                        {/* Menu Input PO */}
                        <Route
                            path="/input-po"
                            element={
                                <ProtectedRoute>
                                    <Layout>
                                        <InputPO />
                                    </Layout>
                                </ProtectedRoute>
                            }
                        />

                        {/* Default redirect ke Input PO */}
                        <Route path="/" element={<Navigate to="/input-po" replace />} />
                        <Route path="*" element={<Navigate to="/input-po" replace />} />
                    </Routes>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;