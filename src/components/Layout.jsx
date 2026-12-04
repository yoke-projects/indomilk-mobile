// src/components/Layout.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    Box, Typography, IconButton, Avatar, Chip,
    BottomNavigation, BottomNavigationAction, Paper
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import StorefrontIcon from '@mui/icons-material/Storefront';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import PersonAddAltIcon from '@mui/icons-material/PersonAddAlt';
import { useAuth } from '../context/AuthContext';

const menuItems = [
    { path: '/input-po', label: 'PO', icon: <ReceiptLongIcon /> },
    { path: '/input-posm', label: 'POSM', icon: <StorefrontIcon /> },
    { path: '/input-absen', label: 'Absen', icon: <EventAvailableIcon /> },
    { path: '/add-user', label: 'User', icon: <PersonAddAltIcon /> },
];

export default function Layout({ children }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [currentPath, setCurrentPath] = useState(location.pathname);
    const [contentKey, setContentKey] = useState(0);

    useEffect(() => {
        setCurrentPath(location.pathname);
        // Force re-render content saat route berubah (pengganti Fade)
        setContentKey(prev => prev + 1);
    }, [location.pathname]);

    const getRoleColor = (role) => {
        switch (role) {
            case 'SPG': return '#4CAF50';
            case 'TEAMLEADER': return '#FF9800';
            case 'MD': return '#0054A6';
            default: return '#757575';
        }
    };

    const handleNav = (event, newValue) => {
        if (!newValue) return;
        setCurrentPath(newValue);
        navigate(newValue);
    };

    return (
        <Box sx={{
            minHeight: '100vh',
            bgcolor: '#F5F7FA',
            pb: '70px',
            display: 'flex',
            flexDirection: 'column'
        }}>
            {/* ===== TOP HEADER ===== */}
            <Box sx={{
                position: 'sticky',
                top: 0,
                zIndex: 100,
                bgcolor: 'white',
                borderBottom: '1px solid #E8ECF1',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}>
                <Box sx={{
                    maxWidth: 600,
                    mx: 'auto',
                    px: 2,
                    py: 1.5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}>
                    {/* Left: User Info */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0 }}>
                        <Avatar sx={{
                            bgcolor: '#0054A6',
                            width: 40,
                            height: 40,
                            fontSize: 16,
                            fontWeight: 700,
                            boxShadow: '0 2px 8px rgba(0,84,166,0.2)',
                        }}>
                            {user?.nama?.charAt(0).toUpperCase() || 'U'}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography sx={{
                                fontSize: 13,
                                fontWeight: 700,
                                color: '#1A1A1A',
                                lineHeight: 1.2,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}>
                                {user?.nama || 'User'}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
                                <Chip
                                    label={user?.role || '-'}
                                    size="small"
                                    sx={{
                                        height: 16,
                                        fontSize: 9,
                                        fontWeight: 700,
                                        bgcolor: getRoleColor(user?.role),
                                        color: 'white',
                                        borderRadius: 1,
                                    }}
                                />
                                <Typography sx={{ fontSize: 10, color: '#8B95A5' }}>
                                    {user?.area} • {user?.region}
                                </Typography>
                            </Box>
                        </Box>
                    </Box>

                    {/* Right: Logout */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <IconButton
                            onClick={logout}
                            size="small"
                            sx={{
                                color: '#EF4444',
                                bgcolor: '#FEE2E2',
                                '&:hover': { bgcolor: '#FECACA' },
                            }}
                        >
                            <LogoutIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                    </Box>
                </Box>
            </Box>

            {/* ===== MAIN CONTENT (Tanpa Transition) ===== */}
            <Box sx={{
                flex: 1,
                maxWidth: 600,
                width: '100%',
                mx: 'auto',
                px: 2,
                py: 2,
            }}>
                {/* Key berubah saat route berubah → force re-mount content */}
                <Box key={contentKey} sx={{ animation: 'fadeIn 0.2s ease' }}>
                    {children}
                </Box>
            </Box>

            {/* ===== BOTTOM NAVIGATION ===== */}
            <Paper
                sx={{
                    position: 'fixed',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    zIndex: 100,
                    borderRadius: '20px 20px 0 0',
                    boxShadow: '0 -4px 20px rgba(0,0,0,0.08)',
                    border: 'none',
                }}
                elevation={0}
            >
                <BottomNavigation
                    value={currentPath}
                    onChange={handleNav}
                    showLabels
                    sx={{
                        maxWidth: 600,
                        mx: 'auto',
                        bgcolor: 'white',
                        py: 0.5,
                    }}
                >
                    {menuItems.map((item) => {
                        const isActive = currentPath === item.path;
                        return (
                            <BottomNavigationAction
                                key={item.path}
                                label={item.label}
                                value={item.path}
                                icon={
                                    <Box sx={{
                                        position: 'relative',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}>
                                        {isActive && (
                                            <Box sx={{
                                                position: 'absolute',
                                                top: -8,
                                                width: 4,
                                                height: 4,
                                                borderRadius: '50%',
                                                bgcolor: '#0054A6',
                                            }} />
                                        )}
                                        {React.cloneElement(item.icon, {
                                            sx: {
                                                fontSize: 22,
                                                color: isActive ? '#0054A6' : '#8B95A5',
                                                transition: 'all 0.2s ease',
                                                transform: isActive ? 'scale(1.1)' : 'scale(1)',
                                            }
                                        })}
                                    </Box>
                                }
                                sx={{
                                    color: isActive ? '#0054A6' : '#8B95A5',
                                    '&.Mui-selected': {
                                        color: '#0054A6',
                                    },
                                    '& .MuiBottomNavigationAction-label': {
                                        fontSize: 10,
                                        fontWeight: isActive ? 700 : 500,
                                        transition: 'all 0.2s ease',
                                        mt: 0.25,
                                    },
                                    transition: 'all 0.2s ease',
                                    py: 1,
                                }}
                            />
                        );
                    })}
                </BottomNavigation>

                {/* Home Indicator (iOS style) */}
                <Box sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    pb: 1,
                    pt: 0.5,
                }}>
                    <Box sx={{
                        width: 40,
                        height: 4,
                        borderRadius: 2,
                        bgcolor: '#D1D5DB',
                    }} />
                </Box>
            </Paper>

            {/* CSS Animation (inline) */}
            <style>{`
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(4px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </Box>
    );
}