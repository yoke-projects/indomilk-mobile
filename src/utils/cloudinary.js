// src/utils/cloudinary.js
// Cloudinary configuration
export const CLOUDINARY_CLOUD_NAME = 'lrb39vau';
export const CLOUDINARY_UPLOAD_PRESET = 'indomilk_posm';
export const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

/**
 * Upload gambar ke Cloudinary (unsigned upload)
 * @param {File} file - File gambar
 * @param {Function} onProgress - Callback progress (0-100)
 * @returns {Promise<string>} URL gambar yang sudah diupload
 */
export const uploadToCloudinary = async (file, onProgress = () => {}) => {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress(percent);
      }
    });

    xhr.open('POST', CLOUDINARY_UPLOAD_URL);

    xhr.onload = () => {
      if (xhr.status === 200) {
        const response = JSON.parse(xhr.responseText);
        resolve(response.secure_url);
      } else {
        reject(new Error('Upload gagal: ' + xhr.statusText));
      }
    };

    xhr.onerror = () => reject(new Error('Upload error'));
    xhr.send(formData);
  });
};