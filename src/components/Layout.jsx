// src/components/Layout.jsx
import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    AppBar, Toolbar, Typography, IconButton, Box, Chip, Avatar, Stack,
    Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Divider
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import PersonAddAltIcon from '@mui/icons-material/PersonAddAlt';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { useAuth } from '../context/AuthContext';
import StorefrontIcon from '@mui/icons-material/Storefront';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';  // ← TAMBAH
const menuItems = [
    { path: '/input-absen', label: 'Absen', icon: <EventAvailableIcon /> },
    { path: '/input-po', label: 'Input PO', icon: <ReceiptLongIcon /> },
    { path: '/input-posm', label: 'Input POSM', icon: <StorefrontIcon /> },
    { path: '/add-user', label: 'Tambah Personil', icon: <PersonAddAltIcon /> },
];

export default function Layout({ children }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [drawerOpen, setDrawerOpen] = useState(false);

    const getRoleColor = (role) => {
        switch (role) {
            case 'SPG': return '#4CAF50';
            case 'TEAMLEADER': return '#FF9800';
            case 'MD': return '#0054A6';
            default: return '#757575';
        }
    };

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#F0F4F8' }}>
            {/* Header */}
            <AppBar position="sticky" elevation={0} sx={{ bgcolor: 'white', borderBottom: '1px solid #E0E0E0' }}>
                <Toolbar sx={{ justifyContent: 'space-between', px: { xs: 1.5, sm: 3 } }}>

                    {/* Kiri: Info User */}
                    <Stack direction="row" spacing={1.5} sx={{ minWidth: 0, alignItems: 'center' }}>
                        <IconButton onClick={() => setDrawerOpen(true)} sx={{ color: '#0054A6' }}>
                            <MenuIcon />
                        </IconButton>
                        <Avatar sx={{ bgcolor: '#0054A6', width: 40, height: 40, fontSize: 18, fontWeight: 700, flexShrink: 0 }}>
                            {user?.nama?.charAt(0).toUpperCase() || 'U'}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="subtitle2" sx={{
                                color: '#0054A6', fontWeight: 700, lineHeight: 1.2,
                                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                                maxWidth: { xs: 100, sm: 200 },
                            }}>
                                {user?.nama || 'User'}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: 'text.secondary', lineHeight: 1, display: 'block',
                                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                                maxWidth: { xs: 100, sm: 200 },
                            }}>
                                {user?.area} - {user?.region}
                            </Typography>
                        </Box>
                    </Stack>

                    {/* Kanan: Role Chip + Logout */}
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Chip label={user?.role || '-'} size="small" sx={{
                            bgcolor: getRoleColor(user?.role), color: 'white', fontWeight: 600, fontSize: 11, height: 26,
                        }} />
                        <IconButton onClick={logout} size="small" sx={{
                            color: '#d32f2f', bgcolor: '#ffebee', '&:hover': { bgcolor: '#ffcdd2' },
                        }} title="Logout">
                            <LogoutIcon fontSize="small" />
                        </IconButton>
                    </Stack>
                </Toolbar>
            </AppBar>

            {/* Drawer Menu */}
            <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
                <Box sx={{ width: 260, pt: 2 }}>
                    <Box sx={{ px: 2, pb: 2, textAlign: 'center' }}>
                        <Typography variant="h6" sx={{ color: '#0054A6', fontWeight: 700 }}>
                            Indomilk Survey
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            Menu Navigasi
                        </Typography>
                    </Box>
                    <Divider />
                    <List>
                        {menuItems.map((item) => (
                            <ListItem key={item.path} disablePadding>
                                <ListItemButton
                                    selected={location.pathname === item.path}
                                    onClick={() => {
                                        navigate(item.path);
                                        setDrawerOpen(false);
                                    }}
                                    sx={{
                                        '&.Mui-selected': {
                                            bgcolor: '#e3f2fd',
                                            borderRight: '3px solid #0054A6',
                                        },
                                    }}
                                >
                                    <ListItemIcon sx={{ color: location.pathname === item.path ? '#0054A6' : 'inherit', minWidth: 40 }}>
                                        {item.icon}
                                    </ListItemIcon>
                                    <ListItemText primary={item.label} />
                                </ListItemButton>
                            </ListItem>
                        ))}
                    </List>
                </Box>
            </Drawer>

            {/* Konten */}
            <Box sx={{ py: 3, px: { xs: 2, sm: 3 } }}>
                {children}
            </Box>
        </Box>
    );
}