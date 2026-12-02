// src/utils/surveySearch.js
import { ref, get } from 'firebase/database';
import { db } from '../firebase';

export const fetchDaftarSekolah = async () => {
    try {
        const surveyRef = ref(db, 'survei_data');
        const snapshot = await get(surveyRef);
        if (!snapshot.exists()) return [];

        const data = snapshot.val();
        const sekolahSet = new Set();

        Object.values(data).forEach(item => {
            const nama = item.namaSekolah || item.nama_sekolah || item['Nama Sekolah'];
            if (nama && String(nama).trim() !== '') {
                sekolahSet.add(String(nama).trim());
            }
        });

        return Array.from(sekolahSet).sort((a, b) => a.localeCompare(b, 'id'));
    } catch (error) {
        console.error('Error fetch daftar sekolah:', error);
        return [];
    }
};

export const fetchKantinBySekolah = async (namaSekolah) => {
    try {
        if (!namaSekolah) return [];

        console.log("?? Mencari kantin untuk sekolah:", namaSekolah);

        const surveyRef = ref(db, 'survei_data');
        const snapshot = await get(surveyRef);

        if (!snapshot.exists()) {
            console.warn("?? Node 'survei_data' kosong.");
            return [];
        }

        const data = snapshot.val();
        const kantinSet = new Set();

        // Normalisasi nama sekolah yang dipilih user (huruf kecil & hapus spasi pinggir)
        const targetSekolah = String(namaSekolah).trim().toLowerCase();

        Object.values(data).forEach(item => {
            // Ambil nama sekolah dari DB dan normalisasi juga
            const dbNamaSekolah = String(item.namaSekolah || item.nama_sekolah || item['Nama Sekolah'] || '').trim().toLowerCase();
            const namaKantin = item.kantinName || item.kantin_name || item['Kantin Name'];

            // Bandingkan dengan lowercase agar tidak sensitif huruf besar/kecil
            if (
                dbNamaSekolah === targetSekolah &&
                namaKantin &&
                String(namaKantin).trim() !== ''
            ) {
                kantinSet.add(String(namaKantin).trim());
            }
        });

        console.log("?? Kantin yang ditemukan:", Array.from(kantinSet));
        return Array.from(kantinSet).sort((a, b) => a.localeCompare(b, 'id'));
    } catch (error) {
        console.error('? Error fetch kantin:', error);
        return [];
    }
};