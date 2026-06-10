import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

// 1. Buat Context
const ThemeContext = createContext();

// 2. Custom Hook agar lebih mudah dipanggil di komponen lain
export const useThemeSettings = () => {
  return useContext(ThemeContext);
};

// Default fallback values
const DEFAULT_THEME = {
  namaSekolah: 'SMKN 2 Kraksaan',
  logoText: 'Tracer Alumni',
  primaryColor: '#3c5759',
  secondaryColor: '#f3f4f4',
  thirdColor: '#9ca3af',
  landingTitle: '',
  landingDescription: '',
  logo: null,
  loginBg: null,
  landingBg: null,
  deskripsiFooter: '',
  emailKontak: '',
  webKontak: '',
  telpKontak: '',
  teksPrivasi: '',
  teksLayanan: '',
  teksDukungan: '',
};


const STORAGE_BASE = import.meta.env.VITE_STORAGE_URL || 'http://localhost:8000/storage';

const fixStorageUrl = (url) => {
  if (!url) return null;
  const storageIndex = url.indexOf('/storage/');
  if (storageIndex !== -1) {
    const relativePath = url.substring(storageIndex + '/storage/'.length);
    return `${STORAGE_BASE}/${relativePath}`;
  }
  return url;
};

// 3. Provider Component
export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    const cached = localStorage.getItem('theme_settings');
    const initialTheme = cached ? JSON.parse(cached) : DEFAULT_THEME;
    
    // Apply colors immediately to DOM on initial render to prevent flickering
    const root = document.documentElement;
    root.style.setProperty('--color-primary', initialTheme.primaryColor);
    root.style.setProperty('--color-secondary', initialTheme.secondaryColor);
    root.style.setProperty('--color-third', initialTheme.thirdColor);
    
    return initialTheme;
  });
  const [isLoading, setIsLoading] = useState(true);

  // Fungsi "Sakti" untuk menginjeksi warna ke CSS Variables
  const applyColorsToDOM = (colors) => {
    const root = document.documentElement;
    root.style.setProperty('--color-primary', colors.primaryColor);
    root.style.setProperty('--color-secondary', colors.secondaryColor);
    root.style.setProperty('--color-third', colors.thirdColor);
  };

  // Helper: map API response ke format frontend theme
  // API Resource mengembalikan: logo, login_bg (URL dari Storage::url())
  // fixStorageUrl diperlukan karena APP_URL backend mungkin tidak sesuai
  const mapApiToTheme = (data) => {
    return {
      namaSekolah: data.nama_sekolah || DEFAULT_THEME.namaSekolah,
      logoText: data.logo_text || DEFAULT_THEME.logoText,
      primaryColor: data.primary_color || DEFAULT_THEME.primaryColor,
      secondaryColor: data.secondary_color || DEFAULT_THEME.secondaryColor,
      thirdColor: data.third_color || DEFAULT_THEME.thirdColor,
      landingTitle: data.landing_title ?? DEFAULT_THEME.landingTitle,
      landingDescription: data.landing_description ?? DEFAULT_THEME.landingDescription,
      logo: fixStorageUrl(data.logo) || DEFAULT_THEME.logo,
      loginBg: fixStorageUrl(data.login_bg) || DEFAULT_THEME.loginBg,
      landingBg: fixStorageUrl(data.landing_bg) || DEFAULT_THEME.landingBg,
      deskripsiFooter: data.deskripsi_footer ?? DEFAULT_THEME.deskripsiFooter,
      emailKontak: data.email_kontak ?? DEFAULT_THEME.emailKontak,
      webKontak: data.web_kontak ?? DEFAULT_THEME.webKontak,
      telpKontak: data.telp_kontak ?? DEFAULT_THEME.telpKontak,
      teksPrivasi: data.teks_privasi ?? DEFAULT_THEME.teksPrivasi,
      teksLayanan: data.teks_layanan ?? DEFAULT_THEME.teksLayanan,
      teksDukungan: data.teks_dukungan ?? DEFAULT_THEME.teksDukungan,
    };
  };

  // Fetch pengaturan tampilan dari backend saat pertama kali web dimuat
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await api.get('/settings/tampilan');
        const apiData = response.data?.data || response.data;

        if (apiData) {
          const mapped = mapApiToTheme(apiData);
          setTheme(mapped);
          localStorage.setItem('theme_settings', JSON.stringify(mapped));
          applyColorsToDOM(mapped);
        } else {
          applyColorsToDOM(DEFAULT_THEME);
        }
      } catch (error) {
        console.warn('Gagal mengambil pengaturan tampilan, menggunakan default:', error.message);
        applyColorsToDOM(DEFAULT_THEME);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // Fetch meta data (title, description, icon) and apply to DOM
  useEffect(() => {
    const applyMetaTags = async () => {
      try {
        const res = await api.get('/metadata');
        const data = res.data?.data;
        if (data) {
          // Update document title & OG title
          if (data.title) {
            document.title = data.title;
            const ogTitle = document.querySelector('meta[property="og:title"]');
            if (ogTitle) ogTitle.setAttribute('content', data.title);
          } else if (theme?.namaSekolah) {
            const defaultTitle = `Study Tracer | ${theme.namaSekolah}`;
            document.title = defaultTitle;
            const ogTitle = document.querySelector('meta[property="og:title"]');
            if (ogTitle) ogTitle.setAttribute('content', defaultTitle);
          }

          // Update meta description & OG description
          if (data.description) {
            let metaDesc = document.querySelector('meta[name="description"]');
            if (metaDesc) metaDesc.setAttribute('content', data.description);
            let ogDesc = document.querySelector('meta[property="og:description"]');
            if (ogDesc) ogDesc.setAttribute('content', data.description);
          }

          // Update favicon & OG image
          if (data.icon_url) {
            let iconUrl = data.icon_url;
            // Fix storage URL if needed
            const storageIndex = iconUrl.indexOf('/storage/');
            if (storageIndex !== -1) {
              const relativePath = iconUrl.substring(storageIndex + '/storage/'.length);
              iconUrl = `${STORAGE_BASE}/${relativePath}`;
            }

            // Update favicon link element
            let faviconLink = document.querySelector('link[rel="icon"]');
            if (faviconLink) {
              faviconLink.href = iconUrl;
            }

            // Update og:image link element
            let ogImg = document.querySelector('meta[property="og:image"]');
            if (ogImg) {
              ogImg.setAttribute('content', iconUrl);
            }
          }
        }
      } catch (error) {
        // Fallback: update title from theme settings at least
        if (theme?.namaSekolah && theme.namaSekolah !== DEFAULT_THEME.namaSekolah) {
          const defaultTitle = `Study Tracer | ${theme.namaSekolah}`;
          document.title = defaultTitle;
          const ogTitle = document.querySelector('meta[property="og:title"]');
          if (ogTitle) ogTitle.setAttribute('content', defaultTitle);
        }
      }
    };

    applyMetaTags();
  }, [theme?.namaSekolah]);

  // Fungsi untuk dipanggil dari halaman "Pengaturan Tampilan" (update lokal saja)
  const updateSettings = (newSettings) => {
    const updatedTheme = { ...theme, ...newSettings };
    setTheme(updatedTheme);
    localStorage.setItem('theme_settings', JSON.stringify(updatedTheme));
    applyColorsToDOM(updatedTheme);
  };

  // Fungsi untuk reload settings dari API (setelah berhasil save di backend)
  const refreshFromApi = async () => {
    try {
      const response = await api.get('/settings/tampilan');
      const apiData = response.data?.data || response.data;
      if (apiData) {
        const mapped = mapApiToTheme(apiData);
        setTheme(mapped);
        localStorage.setItem('theme_settings', JSON.stringify(mapped));
        applyColorsToDOM(mapped);
      }
    } catch (error) {
      console.warn('Gagal refresh pengaturan tampilan:', error.message);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, updateSettings, refreshFromApi, isLoading }}>
      {children}
    </ThemeContext.Provider>
  );
};