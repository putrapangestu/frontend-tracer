import React from 'react';
import { Loader2, Save, X, Edit2, Trash2 } from 'lucide-react';
import SmoothDropdown from '../../admin/SmoothDropdown';

export default function InfoKarierSaatIni({
  career,
  careerInfo,
  showForm,
  currentNeedsCompletion,
  isVerified,
  editingEndDate,
  setEditingEndDate,
  endDateValue,
  setEndDateValue,
  getEndYearsOptions,
  handleUpdateEndDate,
  saving,
  // New props for edit & delete
  onEdit,
  onDelete,
  totalApprovedCareer,
  hasPendingCareer,
  pendingCareerEdit,
  loadingData,
}) {
  if (!careerInfo) return null;

  const canEdit = isVerified && !hasPendingCareer;
  const canDelete = isVerified && !hasPendingCareer && totalApprovedCareer > 1;

  return (
    <div className={`relative border border-slate-200 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 mb-6 bg-white transition-all duration-300 ${showForm ? 'animate-in slide-in-from-top-4' : ''}`}>
      {currentNeedsCompletion && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
          Data alamat atau kota pada status karier ini belum lengkap. Silakan lengkapi pada pengajuan status karier berikutnya agar titik sebaran peta akurat.
        </div>
      )}

      {/* Pending edit banner */}
      {pendingCareerEdit && (
        <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-800 flex items-start gap-2">
          <Edit2 size={14} className="shrink-0 mt-0.5 text-blue-500" />
          <span>Perubahan data karier sedang menunggu persetujuan admin.</span>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex items-center justify-between mb-4">
        <label className="block text-[10px] font-black text-primary/40 uppercase tracking-widest">Status Karier</label>
        <div className="flex items-center gap-2">
          {onEdit && (
            <button
              onClick={onEdit}
              disabled={!canEdit || loadingData}
              title={loadingData ? 'Memuat data...' : !canEdit ? (hasPendingCareer ? 'Menunggu persetujuan admin' : 'Verifikasi akun diperlukan') : 'Edit status karier'}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                canEdit && !loadingData
                  ? 'bg-primary/10 text-primary hover:bg-primary hover:text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              {loadingData ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Edit2 size={13} />
              )}
              <span className="hidden md:inline">{loadingData ? 'Memuat...' : 'Edit'}</span>
            </button>
          )}
          {onDelete && totalApprovedCareer > 1 && (
            <button
              onClick={onDelete}
              disabled={!canDelete}
              title={!canDelete ? (hasPendingCareer ? 'Menunggu persetujuan admin' : 'Verifikasi akun diperlukan') : 'Hapus status karier'}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                canDelete
                  ? 'bg-red-50 text-red-500 hover:bg-red-500 hover:text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Trash2 size={13} />
              <span className="hidden md:inline">Hapus</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="sm:col-span-2">
          <div className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-primary">{career?.status || '-'}</div>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-black text-primary/40 uppercase tracking-widest mb-2">Periode</label>
          {editingEndDate ? (
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-primary">
                  {career?.tahun_mulai || '-'}
                </div>
                <span className="text-sm font-bold text-primary">-</span>
                <div className="flex-1 min-w-[120px] relative z-50">
                  <SmoothDropdown
                    isSearchable={true}
                    placeholder="Pilih Tahun"
                    options={getEndYearsOptions(career?.tahun_mulai)}
                    value={endDateValue}
                    onSelect={(val) => setEndDateValue(val)}
                  />
                </div>
              </div>
              <button
                onClick={handleUpdateEndDate}
                disabled={saving}
                className="cursor-pointer flex items-center gap-1 px-3 py-3 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/80 transition-all disabled:opacity-50"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              </button>
              <button
                onClick={() => {
                  setEditingEndDate(false);
                  setEndDateValue('');
                }}
                className="cursor-pointer p-3 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-all"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-primary">
                {career?.tahun_mulai || '-'} - {career?.tahun_selesai || 'Sekarang'}
              </div>
              {!career?.tahun_selesai && isVerified && (
                <button
                  onClick={() => setEditingEndDate(true)}
                  className="cursor-pointer flex items-center gap-1 px-3 py-3 bg-slate-100 text-primary rounded-xl text-xs font-bold hover:bg-slate-200 transition-all"
                  title="Edit tahun selesai"
                >
                  <Edit2 size={14} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* TAMPILAN FIELD DETAIL */}
        {careerInfo.fields.map((field, index) => (
          <div key={index} className={field.label === 'Alamat' || field.label === 'Program Studi / Jurusan' || field.label === 'Jalur Masuk' ? 'sm:col-span-2' : ''}>
            <label className="block text-[10px] font-black text-primary/40 uppercase tracking-widest mb-2">
              {field.label}
            </label>
            <div className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-primary">
              {field.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}