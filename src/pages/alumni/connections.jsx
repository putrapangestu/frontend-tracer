import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Ban, Link2, Loader2, Search, Send, UserPlus } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { STORAGE_BASE_URL } from '../../api/axios';
import { useConnections } from '../../hooks/useConnections';
import { alumniApi } from '../../api/alumni';
import Connection from '../../components/alumni/Connection';
import Pagination from '../../components/admin/Pagination';
import SmoothDropdown from '../../components/admin/SmoothDropdown';

import ConnectionImg from '../../assets/connection.png';

const TABS = [
  { key: 'my', label: 'My Connections', icon: Link2 },
  { key: 'pending', label: 'Pending', icon: UserPlus },
  { key: 'sent', label: 'Sent', icon: Send },
  { key: 'blocked', label: 'Blocked', icon: Ban },
];

const STATUS_BY_TAB = {
  my: 'accepted',
  pending: 'pending_incoming',
  sent: 'pending_sent',
  blocked: 'blocked_by_me',
};

function getImageUrl(path) {
  if (!path) return null;
  if (String(path).startsWith('http')) return path;
  return `${STORAGE_BASE_URL}/${path}`;
}

function getAvatarFallback(name) {
  const safeName = (name || 'A').toString().trim() || 'A';
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(safeName)}&background=3C5759&color=fff&size=200`;
}

function getAlumniId(entity) {
  if (!entity) return null;
  return entity.id || entity.id_alumni || entity.alumni_id || entity.id_users || null;
}

function isBlockedByThem(item) {
  if (!item) return false;
  const candidate = item?.data ?? item;
  return Boolean(
    candidate?.is_blocked_by_them ??
    candidate?.blocked_by_them ??
    candidate?.blocked_by_addressee ??
    candidate?.blocked_by_target ??
    candidate?.relationship?.blocked_by_them ??
    candidate?.connection?.blocked_by_them ??
    false
  );
}

function mapConnectionItem(item, tabKey) {
  if (isBlockedByThem(item)) return null;

  const profile =
    item.alumni ||
    item.profile ||
    item.user ||
    item.requester ||
    item.addressee ||
    item.blocked ||
    item.target ||
    item;

  const id = getAlumniId(profile) || getAlumniId(item);

  const name =
    profile.nama ||
    profile.name ||
    profile.nama_alumni ||
    profile.full_name ||
    '-';

  const major =
    profile.jurusan?.nama ||
    profile.jurusan ||
    profile.major ||
    '-';

  const year =
    profile.angkatan ||
    profile.tahun_masuk ||
    profile.graduation_year ||
    profile.tahun_lulus ||
    '-';

  const role =
    profile.role ||
    profile.current_career?.status ||
    item.role ||
    '-';

  const company =
    profile.company ||
    profile.current_career?.pekerjaan?.perusahaan?.nama ||
    profile.current_career?.kuliah?.universitas?.nama ||
    profile.current_career?.wirausaha?.nama_usaha ||
    '-';

  const photo = profile.foto || profile.photo || null;

  const connectionId =
    item.id_connection ||
    item.connection_id ||
    item.id ||
    null;

  return {
    id,
    name,
    major,
    year,
    role,
    company,
    photo,
    connectionId,
    statusEntry: {
      status: STATUS_BY_TAB[tabKey] || 'none',
      connectionId,
      raw: item,
    },
  };
}

export default function ConnectionsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user: authUser } = useAuth();
  const {
    listLoading,
    actionLoadingMap,
    fetchMyConnections,
    fetchPendingRequests,
    fetchSentRequests,
    fetchBlockedUsers,
    sendRequest,
    acceptRequest,
    rejectRequest,
    removeOrCancel,
    block,
    unblock,
    refreshPendingCount,
  } = useConnections();

  // Helper to get active tab from query params
  const getQueryTab = useCallback(() => {
    const queryTab = new URLSearchParams(location.search).get('tab');
    return TABS.some((t) => t.key === queryTab) ? queryTab : 'my';
  }, [location.search]);

  const [activeTab, setActiveTab] = useState(getQueryTab);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [pageMeta, setPageMeta] = useState({ currentPage: 1, lastPage: 1, total: 0, perPage: 12 }); // PERUBAHAN: Ubah perPage ke 12 agar genap dibagi 3 kolom

  // State for all connection counts
  const [counts, setCounts] = useState({
    my: 0,
    pending: 0,
    sent: 0,
    blocked: 0
  });

  const fetchCounts = useCallback(async () => {
    try {
      // 1. Fetch my connections count & pending incoming count
      const statsRes = await alumniApi.getMyConnectionStats();
      const stats = statsRes.data?.data || statsRes.data || {};
      
      // 2. Fetch sent requests count
      const sentRes = await alumniApi.getSentConnectionRequests({ per_page: 1 });
      const sentPayload = sentRes?.data?.data ?? sentRes?.data ?? {};
      const sentTotal = sentPayload.total ?? sentPayload.meta?.total ?? (Array.isArray(sentPayload.data) ? sentPayload.data.length : 0);
      
      // 3. Fetch blocked users count
      const blockedRes = await alumniApi.getBlockedAlumni({ per_page: 1 });
      const blockedPayload = blockedRes?.data?.data ?? blockedRes?.data ?? {};
      const blockedTotal = blockedPayload.total ?? blockedPayload.meta?.total ?? (Array.isArray(blockedPayload.data) ? blockedPayload.data.length : 0);

      setCounts({
        my: stats.connections_count ?? stats.connections ?? 0,
        pending: stats.pending_requests_count ?? stats.pending_requests ?? 0,
        sent: Number(sentTotal || 0),
        blocked: Number(blockedTotal || 0)
      });
    } catch (err) {
      console.error('Error fetching connection counts:', err);
    }
  }, []);

  // Fetch counts on mount
  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  // Sync activeTab when query param changes
  useEffect(() => {
    const qTab = getQueryTab();
    if (qTab !== activeTab) {
      setActiveTab(qTab);
    }
  }, [getQueryTab, activeTab]);

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    navigate(`/alumni/connections?tab=${tabKey}`, { replace: true });
  };

  const [searchName, setSearchName] = useState('');
  const [nameSort, setNameSort] = useState('az'); // 'az' | 'za'

  const handleSearchSubmit = useCallback((e) => {
    e.preventDefault();
  }, []);

  const isLoading = listLoading[activeTab] || false;

  const fetcherByTab = useMemo(() => ({
    my: fetchMyConnections,
    pending: fetchPendingRequests,
    sent: fetchSentRequests,
    blocked: fetchBlockedUsers,
  }), [fetchBlockedUsers, fetchMyConnections, fetchPendingRequests, fetchSentRequests]);

  const loadTabData = useCallback(async (tabKey, page = 1) => {
    setError('');
    try {
      const fetcher = fetcherByTab[tabKey];
      if (!fetcher) return;

      const result = await fetcher({ page, per_page: 12 }); // PERUBAHAN: Gunakan per_page 12
      const mapped = (result.data || []).map((item) => mapConnectionItem(item, tabKey)).filter(Boolean);

      setItems(mapped);
      setPageMeta({
        currentPage: result.currentPage,
        lastPage: result.lastPage,
        total: result.total,
        perPage: result.perPage || 12, // PERUBAHAN: Update meta perPage
      });
    } catch (err) {
      setItems([]);
      setError(err?.response?.data?.message || 'Gagal memuat data koneksi.');
    }
  }, [fetcherByTab]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      loadTabData(activeTab, 1);
    });

    return () => {
      cancelled = true;
    };
  }, [activeTab, loadTabData]);

  useEffect(() => {
    const handleRealtime = () => {
      loadTabData(activeTab, pageMeta.currentPage || 1);
      refreshPendingCount();
      fetchCounts();
    };

    window.addEventListener('reverb:notification.received', handleRealtime);
    return () => window.removeEventListener('reverb:notification.received', handleRealtime);
  }, [activeTab, loadTabData, pageMeta.currentPage, refreshPendingCount, fetchCounts]);

  const myAlumniId = getAlumniId(authUser?.profile) || getAlumniId(authUser);

  const runAndRefresh = useCallback(async (handler, ...handlerArgs) => {
    if (!handler) return;
    await handler(...handlerArgs);
    await loadTabData(activeTab, pageMeta.currentPage || 1);
    await refreshPendingCount();
    await fetchCounts();
  }, [activeTab, loadTabData, pageMeta.currentPage, refreshPendingCount, fetchCounts]);

  const emptyMessage = {
    my: 'Belum ada koneksi diterima.',
    pending: 'Belum ada permintaan masuk.',
    sent: 'Belum ada permintaan terkirim.',
    blocked: 'Belum ada alumni yang diblokir.',
  }[activeTab];

  const visibleItems = useMemo(() => {
    const normalizedQuery = (searchName || '').trim().toLowerCase();

    let next = items;
    if (normalizedQuery) {
      next = next.filter((it) => (it?.name || '').toString().toLowerCase().includes(normalizedQuery));
    }

    next = [...next].sort((a, b) => {
      const an = (a?.name || '').toString();
      const bn = (b?.name || '').toString();
      const base = an.localeCompare(bn, 'id', { sensitivity: 'base' });
      return nameSort === 'za' ? -base : base;
    });

    return next;
  }, [items, nameSort, searchName]);

  const isFiltering = Boolean((searchName || '').trim());

  return (
    <div className="w-full min-h-screen bg-[#f8f9fa]">
      <section className="relative pt-28 pb-20 w-full z-30 bg-primary rounded-b-[2.5rem] overflow-hidden">
        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12 flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div className="max-w-2xl">
            <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight mb-4 capitalize">
              Connections
            </h1>
            <p className="text-white/80 text-sm md:text-base font-medium leading-relaxed">
              Kelola koneksi alumni, permintaan masuk, permintaan terkirim, dan daftar block dalam satu tempat.
            </p>
          </div>

          <div className="hidden lg:flex items-center justify-center opacity-80">
            <img src={ConnectionImg} alt="connections" className="w-56 xl:w-64" />
          </div>
        </div>
      </section>

      <main className="w-full max-w-7xl mx-auto px-6 lg:px-12 relative z-40 -mt-10 pb-12">
        <div className="bg-white p-4 md:p-6 rounded-md shadow-xl border border-slate-100 mb-8">
          {/* SEARCH & FILTER FORM (standar alumni) */}
          <div className="flex flex-col lg:flex-row lg:items-start gap-3 w-full">
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-11.75 w-full lg:flex-1 border-2 border-gray-100 rounded-xl bg-white overflow-hidden transition-all focus-within:border-gray-200"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="absolute left-3 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Cari berdasarkan nama alumni..."
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  className="w-full h-full pl-10 pr-4 bg-transparent text-sm text-slate-700 placeholder:text-gray-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="bg-primary text-white px-6 md:px-8 h-full font-bold text-sm hover:bg-primary/80 transition-colors cursor-pointer border-l-2 border-gray-100"
              >
                Cari
              </button>
            </form>

            <div className="flex flex-wrap lg:flex-nowrap gap-3 w-full lg:w-auto shrink-0">
              <div className="w-full lg:w-48 relative z-50">
                <SmoothDropdown
                  options={['A - Z', 'Z - A']}
                  value={nameSort === 'za' ? 'Z - A' : 'A - Z'}
                  onSelect={(val) => setNameSort(val === 'Z - A' ? 'za' : 'az')}
                  placeholder="Urutkan Nama"
                />
              </div>
            </div>
          </div>

          {/* TAB LAYOUT */}
          <div className="flex border-b border-slate-100 mt-6 overflow-x-auto scrollbar-none gap-6 md:gap-8">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              const count = counts[tab.key] || 0;

              return (
                <button
                  key={tab.key}
                  onClick={() => handleTabChange(tab.key)}
                  className={`relative pb-3.5 flex items-center gap-2 text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer whitespace-nowrap focus:outline-none ${
                    active
                      ? 'text-primary font-bold'
                      : 'text-slate-400 hover:text-slate-600 font-semibold'
                  }`}
                >
                  <Icon size={16} className={active ? 'text-primary' : 'text-slate-400'} />
                  <span>{tab.label}</span>
                  
                  {/* Badge count */}
                  <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[10px] font-black leading-none transition-all ${
                    active 
                      ? 'bg-primary/10 text-primary font-black' 
                      : 'bg-slate-100 text-slate-500 font-semibold'
                  }`}>
                    {count}
                  </span>
                  
                  {/* Active Indicator Underline */}
                  {active && (
                    <motion.div
                      layoutId="activeTabUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.75 bg-primary rounded-t-full"
                      transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {error ? (
          <div className="bg-white rounded-md p-10 border border-slate-100 shadow-sm text-center">
            <AlertCircle size={44} className="text-red-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-600 mb-4">{error}</p>
            <button
              onClick={() => loadTabData(activeTab, pageMeta.currentPage || 1)}
              className="px-6 py-3 rounded-xl bg-primary text-white text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer shadow-md"
            >
              Coba Lagi
            </button>
          </div>
        ) : isLoading ? (
          <div className="bg-white rounded-md p-16 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 size={24} className="animate-spin text-primary" /> 
            <span className="font-semibold text-sm">Memuat data koneksi...</span>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="bg-white rounded-md p-16 border border-slate-100 shadow-sm text-center text-slate-500 font-medium">
            {isFiltering ? 'Tidak ada hasil yang cocok.' : emptyMessage}
          </div>
        ) : (
          <>
            {/* PERUBAHAN: Layout Grid 3 Kolom & Card Horizontal */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleItems.map((item) => {
                const image = getImageUrl(item.photo);
                const fallbackAvatar = getAvatarFallback(item.name);
                const isSelf = String(item.id) === String(myAlumniId);

                return (
                  <div
                    key={`${activeTab}-${item.id}-${item.connectionId || 'none'}`}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col md:flex-row" // mobile: vertical, desktop: horizontal
                  >
                    {/* BAGIAN KIRI: FOTO (w-[40%]) */}
                    <div className="w-full h-40 md:h-full md:w-[40%] shrink-0 bg-slate-100 md:border-r border-slate-100 overflow-hidden">
                      <img
                        src={image || fallbackAvatar}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          if (e.currentTarget.src !== fallbackAvatar) e.currentTarget.src = fallbackAvatar;
                        }}
                      />
                    </div>

                    {/* BAGIAN KANAN: DATA & ACTIONS (w-[60%]) */}
                    <div className="w-full md:w-[60%] p-4 flex flex-col h-full">
                      {/* Info Detail */}
                      <div className="space-y-1 mb-4">
                        <h3 className="text-sm font-black text-primary line-clamp-1 pr-1" title={item.name}>{item.name}</h3>
                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1 line-clamp-1">
                          {item.major} - {item.year.toString()}
                        </p>
                        
                        {/* Opsional: Tampilkan role/pekerjaan hanya jika datanya ada (bukan '-') */}
                        {item.role && item.role !== '-' && (
                           <p className="text-xs text-slate-600 font-medium line-clamp-1 leading-snug mt-1">
                             {item.role} {item.company && item.company !== '-' ? `di ${item.company}` : ''}
                           </p>
                        )}
                      </div>

                      {/* Status & Actions - Didorong ke bawah dengan 'mt-auto' agar tidak mepet */}
                      <div className="mt-4 md:mt-auto mb-3 flex flex-col gap-2.5 [&_div.badge]:p-0! [&_div.badge]:border-0! [&_div.badge]:bg-transparent! [&_div.actions]:mt-0!">
                        <Connection
                          alumniId={item.id}
                          isSelf={isSelf}
                          statusEntry={item.statusEntry}
                          onConnect={(...args) => runAndRefresh(sendRequest, ...args)}
                          onAccept={(...args) => runAndRefresh(acceptRequest, ...args)}
                          onReject={(...args) => runAndRefresh(rejectRequest, ...args)}
                          onRemove={(...args) => runAndRefresh(removeOrCancel, ...args)}
                          onBlock={(...args) => runAndRefresh(block, ...args)}
                          onUnblock={(...args) => runAndRefresh(unblock, ...args)}
                          isActionLoading={actionLoadingMap[String(item.id)]}
                          compact
                          mode="actions"
                        />
                      </div>

                      {/* Link Profil di paling bawah kanan */}
                      <div className="pt-2 border-t border-slate-100 flex justify-end md:justify-end">
                        <button
                          onClick={() => navigate(`/alumni/daftar-alumni/${item.id}`)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:text-primary/70 transition-colors cursor-pointer"
                        >
                          Lihat Profil <ArrowRight size={12} strokeWidth={3} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {pageMeta.lastPage > 1 && (
              <div className="mt-10 bg-white rounded-md shadow-sm border border-slate-100 overflow-hidden">
                <Pagination
                  currentPage={pageMeta.currentPage}
                  totalPages={pageMeta.lastPage}
                  onPageChange={(page) => loadTabData(activeTab, page)}
                />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}