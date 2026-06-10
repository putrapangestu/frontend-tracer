import React from 'react';
import { motion } from 'framer-motion';
import LockOverlay from '../LockOverlay';

// --- DATA DUMMY ---
const dummyUniversitas = [
  { id: 1, name: "Universitas Indonesia", location: "Depok", alumniCount: 120, color: "#EAB308" },
  { id: 2, name: "Institut Teknologi Bandung", location: "Bandung", alumniCount: 95, color: "#0EA5E9" },
  { id: 3, name: "Universitas Brawijaya", location: "Malang", alumniCount: 84, color: "#6366F1" },
  { id: 4, name: "Universitas Diponegoro", location: "Semarang", alumniCount: 62, color: "#F43F5E" },
  { id: 5, name: "Universitas Airlangga", location: "Surabaya", alumniCount: 45, color: "#10B981" },
];

export default function TopPerusahaan({
  data,
  dataUniversitas,
  locked
}) {
  const univList = dataUniversitas?.length > 0 ? dataUniversitas : dummyUniversitas;
  const topCompanies = data?.length > 0 ? data.slice(0, 5) : [];
  const topUnivs = univList.slice(0, 5);

  const maxCompAlumni = Math.max(...(topCompanies.map(c => c.alumniCount) || [1]));
  const maxUnivAlumni = Math.max(...(topUnivs.map(u => u.alumniCount) || [1]));

  return (
    <section className="py-12 bg-[#FAFAFB] min-h-screen font-sans">
      
      <div className="max-w-7xl mx-auto px-6 mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 relative">

          {/* STATS: COMPANIES */}
          <div className={`space-y-8 ${locked ? 'blur-sm select-none' : ''}`}>
            <div className="space-y-1">
              <span className="text-primary font-bold text-4xl">01</span>
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">Top 5 Perusahaan</h3>
              <p className="text-slate-500 text-sm">Top Perusahaan yang banyak menyerap alumni.</p>
            </div>

            <div className="space-y-10">
              {topCompanies.map((comp, idx) => (
                <div key={idx} className="group relative">
                  <div className="flex justify-between items-end mb-2">
                    <div className="flex flex-col pb-1">
                      {/* Rank dihapus */}
                      <span className="text-lg font-bold text-slate-800 group-hover:text-primary transition-colors leading-none">
                        {comp.name}
                      </span>
                    </div>
                    <div className="text-right flex flex-col gap-1">
                      <span className="text-2xl font-black text-slate-900 leading-none">{comp.alumniCount}</span>
                      <span className="block text-[10px] font-bold text-slate-400 uppercase leading-none">Alumni</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200/50 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(comp.alumniCount / maxCompAlumni) * 100}%` }}
                      transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full bg-primary"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* STATS: UNIVERSITIES */}
          <div className={`space-y-8 ${locked ? 'blur-sm select-none' : ''}`}>
            <div className="space-y-1">
              <span className="text-third font-bold text-4xl">02</span>
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">Top 5 Universitas</h3>
              <p className="text-slate-500 text-sm">Universitas yang digemari para alumni.</p>
            </div>

            <div className="space-y-10">
              {topUnivs.map((univ, idx) => (
                <div key={idx} className="group relative">
                  <div className="flex justify-between items-end mb-2">
                    <div className="flex flex-col pb-1">
                      <span className="text-lg font-bold text-slate-800 group-hover:text-third transition-colors leading-none">
                        {univ.name}
                      </span>
                    </div>
                    <div className="text-right flex flex-col gap-1">
                      <span className="text-2xl font-black text-slate-900 leading-none">{univ.alumniCount}</span>
                      <span className="block text-[10px] font-bold text-slate-400 uppercase leading-none">Alumni</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200/50 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(univ.alumniCount / maxUnivAlumni) * 100}%` }}
                      transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full bg-third"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* OVERLAY */}
          {locked && (
            <LockOverlay message="Verifikasi & isi kuesioner untuk akses" />
          )}
        </div>
      </div>
    </section>
  );
}