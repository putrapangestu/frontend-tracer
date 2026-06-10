import React, { useState, useEffect } from 'react';
import { User, Briefcase, Award, Layout, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import ProfileHeader from '../../components/alumni/profile/ProfileHeader';
import ProfileSidebar from '../../components/alumni/profile/ProfileSidebar';
import { alumniApi } from '../../api/alumni';
import { useAuth } from '../../context/AuthContext';

// Import Komponen Tab
import TabDetailPribadi from '../../components/alumni/profile/TabDetailPribadi';
import TabStatusKarier from '../../components/alumni/profile/TabStatusKarier';
import TabDeskripsiKarier from '../../components/alumni/profile/TabDeskripsiKarier';
import TabKeahlian from '../../components/alumni/profile/TabKeahlian';
import TabPortofolio from '../../components/alumni/profile/TabPortofolio';
import { ProfilSkeleton } from '../../components/alumni/skeleton';
import { useThemeSettings } from '../../context/ThemeContext';
import { toastSuccess } from '../../utilitis/alert';

function buildDisplayProfile(profile) {
  if (!profile) return profile;
  const latest = profile.latest_personal_info;
  if (!latest || typeof latest !== 'object') return profile;

  const next = { ...profile };

  if (latest.nama_alumni ?? latest.nama) next.nama = latest.nama_alumni ?? latest.nama;
  if (latest.nis !== undefined) next.nis = latest.nis;
  if (latest.nisn !== undefined) next.nisn = latest.nisn;
  if (latest.tempat_lahir !== undefined) next.tempat_lahir = latest.tempat_lahir;
  if (latest.tanggal_lahir !== undefined) next.tanggal_lahir = latest.tanggal_lahir;
  if (latest.jenis_kelamin !== undefined) next.jenis_kelamin = latest.jenis_kelamin;
  if (latest.alamat !== undefined) next.alamat = latest.alamat;
  if (latest.no_hp !== undefined) next.no_hp = latest.no_hp;
  if (latest.tahun_masuk !== undefined) next.tahun_masuk = latest.tahun_masuk;
  if (latest.foto !== undefined) next.foto = latest.foto;
  if (latest.foto_path !== undefined) next.foto = latest.foto_path;
  if (latest.foto_sampul !== undefined) next.foto_sampul = latest.foto_sampul;
  if (latest.gambar_path !== undefined) next.foto_sampul = latest.gambar_path;

  next.latest_personal_info = {
    ...latest,
    changed_fields: latest.changed_fields || latest.pending_fields || [],
    pending_update_id: latest.pending_update_id || latest.pending_id || null,
  };

  next.latest_pending_fields = next.latest_personal_info.changed_fields;
  next.latest_personal_info_status = latest.status || null;
  next.latest_personal_info_pending_id = next.latest_personal_info.pending_update_id;

  return next;
}

export default function Profil() {
  const navigate = useNavigate();
  const { theme } = useThemeSettings();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('detail');
  const [triggerEdit, setTriggerEdit] = useState(false);

  function handlePerbarui() {
    setActiveTab('detail');
    setTriggerEdit(prev => !prev);
  }

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    try {
      setLoading(true);
      const res = await alumniApi.getProfile();
      setProfile(res.data.data);
    } catch (err) {
      console.error('Failed to load profile', err);
    } finally {
      setLoading(false);
    }
  }

  async function refreshProfile() {
    try {
      const res = await alumniApi.getProfile();
      setProfile(res.data.data);
    } catch (err) {
      console.error('Failed to refresh profile', err);
    }
  }

  function showSuccess(msg) {
    toastSuccess(msg);
  }

  const displayProfile = buildDisplayProfile(profile);
  const { user } = useAuth();
  const isVerified = user?.can_access_all ?? false;

  if (loading) return <ProfilSkeleton />;

  return (
    <div className="min-h-screen bg-[#f8f9fa] font-sans flex flex-col">
      <main className="flex-1 w-full mt-5 max-w-7xl mx-auto px-6 lg:px-12 pt-28 pb-16">

        {/* Props onGantiTab sudah dibuang karena murni pakai URL */}
        <ProfileHeader
          profile={displayProfile}
          onPerbarui={handlePerbarui}
          isVerified={isVerified}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <ProfileSidebar
            profile={displayProfile}
            onRefresh={refreshProfile}
            onShowSuccess={showSuccess}
            isVerified={isVerified}
          />
          <div className="lg:col-span-8 bg-white rounded-md shadow-sm flex flex-col border border-slate-100">

            <div className="flex border-b border-slate-100 px-2 overflow-x-auto md:overflow-x-hidden whitespace-nowrap scrollbar-hide">
              <button
                onClick={() => setActiveTab('detail')}
                className={`flex shrink-0 items-center gap-2 px-6 py-5 text-sm font-bold sm:border-b-2 whitespace-nowrap cursor-pointer transition-all ${activeTab === 'detail' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:bg-slate-50 hover:text-primary/70'}`}
              >
                <User size={16} /> Detail Pribadi
              </button>

              <button
                onClick={() => setActiveTab('karier')}
                className={`flex shrink-0 items-center gap-2 px-6 py-5 text-sm font-bold sm:border-b-2 whitespace-nowrap cursor-pointer transition-all ${activeTab === 'karier' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:bg-slate-50 hover:text-primary/70'}`}
              >
                <Briefcase size={16} /> Status Karier
              </button>
              <button onClick={() => setActiveTab('deskripsi_karier')} className={`flex shrink-0  items-center gap-2 px-6 py-5 text-sm font-bold sm:border-b-2 whitespace-nowrap cursor-pointer transition-all ${activeTab === 'deskripsi_karier' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:bg-slate-50 hover:text-primary/70'}`}>
                <FileText size={16} /> Deskripsi Karier
              </button>
              <button onClick={() => setActiveTab('keahlian')} className={`flex shrink-0  items-center gap-2 px-6 py-5 text-sm font-bold sm:border-b-2 whitespace-nowrap cursor-pointer transition-all ${activeTab === 'keahlian' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:bg-slate-50 hover:text-primary/70'}`}>
                <Award size={16} /> Keahlian
              </button>
              <button onClick={() => setActiveTab('portofolio')} className={`flex shrink-0  items-center gap-2 px-6 py-5 text-sm font-bold sm:border-b-2 whitespace-nowrap cursor-pointer transition-all ${activeTab === 'portofolio' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:bg-slate-50 hover:text-primary/70'}`}>
                <Layout size={16} /> Portofolio
              </button>
            </div>

            {/* Render Tab Konten Secara Dinamis */}
            {activeTab === 'detail' && <TabDetailPribadi profile={displayProfile} onRefresh={refreshProfile} onShowSuccess={showSuccess} triggerEdit={triggerEdit} isVerified={isVerified} />}
            {activeTab === 'karier' && <TabStatusKarier profile={displayProfile} onRefresh={refreshProfile} onShowSuccess={showSuccess} isVerified={isVerified} />}
            {activeTab === 'deskripsi_karier' && <TabDeskripsiKarier profile={displayProfile} onRefresh={refreshProfile} onShowSuccess={showSuccess} isVerified={isVerified} />}
            {activeTab === 'keahlian' && <TabKeahlian profile={displayProfile} onRefresh={refreshProfile} onShowSuccess={showSuccess} isVerified={isVerified} />}
            {activeTab === 'portofolio' && <TabPortofolio profile={displayProfile} onRefresh={refreshProfile} onShowSuccess={showSuccess} isVerified={isVerified} />}
          </div>
        </div>
      </main>

      <style dangerouslySetInnerHTML={{ __html: `.hide-scrollbar::-webkit-scrollbar { display: none; }` }} />
    </div>
  );
}