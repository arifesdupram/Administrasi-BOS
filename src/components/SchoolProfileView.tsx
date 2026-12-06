import React, { useRef, useState } from 'react';
import {
  Building2,
  CalendarPlus,
  Check,
  Download,
  ImagePlus,
  Plus,
  Store,
  Trash2,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AppWorkspaceState,
  MasterPegawai,
  MasterRekanan,
  SchoolProfile,
  SumberDanaConfig,
  SumberDanaType,
} from '../types/bos';
import { formatRupiah } from '../utils/formatters';
import {
  downloadPegawaiTemplateExcel,
  parsePegawaiExcelFile,
} from '../utils/excelHelper';

interface SchoolProfileViewProps {
  workspace: AppWorkspaceState;
  onUpdateProfile: (profile: SchoolProfile) => void;
  onUpdateSumberDana: (list: SumberDanaConfig[]) => void;
  onUpdateMasterPegawai: (list: MasterPegawai[]) => void;
  onUpdateMasterRekanan: (list: MasterRekanan[]) => void;
  onSwitchYear: (year: number) => void;
  onCreateYear: (year: number, copyProfileAndRkas: boolean) => void;
  onImportBackup: (data: AppWorkspaceState) => void;
}

export const SchoolProfileView: React.FC<SchoolProfileViewProps> = ({
  workspace,
  onUpdateProfile,
  onUpdateSumberDana,
  onUpdateMasterPegawai,
  onUpdateMasterRekanan,
  onSwitchYear,
  onCreateYear,
  onImportBackup,
}) => {
  const yearData = workspace.years[workspace.activeYear];
  const [profile, setProfile] = useState<SchoolProfile>(yearData.schoolProfile);
  const [sumberList, setSumberList] = useState<SumberDanaConfig[]>(yearData.sumberDanaList);
  const [pegawaiList, setPegawaiList] = useState<MasterPegawai[]>(yearData.masterPegawai ?? []);
  const [rekananList, setRekananList] = useState<MasterRekanan[]>(yearData.masterRekanan ?? []);
  const [pegawaiImportNotice, setPegawaiImportNotice] = useState('');
  const [newYearInput, setNewYearInput] = useState<string>(String(workspace.activeYear + 1));
  const [copyFromCurrent, setCopyFromCurrent] = useState<boolean>(true);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const backupInputRef = useRef<HTMLInputElement>(null);
  const pegawaiFileInputRef = useRef<HTMLInputElement>(null);

  // Sync local form state when activeYear changes
  React.useEffect(() => {
    const yd = workspace.years[workspace.activeYear];
    if (yd) {
      setProfile(yd.schoolProfile);
      setSumberList(yd.sumberDanaList);
      setPegawaiList(yd.masterPegawai ?? []);
      setRekananList(yd.masterRekanan ?? []);
    }
  }, [workspace.activeYear, workspace.years]);

  const handleSaveAll = () => {
    onUpdateProfile(profile);
    onUpdateSumberDana(sumberList);
    onUpdateMasterPegawai(pegawaiList.filter((p) => p.nama.trim() !== ''));
    onUpdateMasterRekanan(rekananList.filter((r) => r.nama.trim() !== ''));
    setSavedNotice('Profil sekolah, kop surat, sumber dana, dan master daftar hadir/rekanan berhasil disimpan.');
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const handleImportPegawaiFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await parsePegawaiExcelFile(file, profile.namaSekolah);
      if (imported.length === 0) {
        setPegawaiImportNotice('Tidak ada data nama yang terbaca dari file.');
      } else {
        const existingNames = new Set(pegawaiList.map((p) => p.nama.trim().toLowerCase()));
        const uniqueNew = imported.filter((p) => !existingNames.has(p.nama.toLowerCase()));
        const next = [...pegawaiList, ...uniqueNew];
        setPegawaiList(next);
        onUpdateMasterPegawai(next);
        setPegawaiImportNotice(
          uniqueNew.length > 0
            ? `Berhasil mengimpor ${uniqueNew.length} nama baru ke Master Daftar Hadir.`
            : 'Seluruh nama dalam file sudah terdaftar.'
        );
      }
    } catch {
      setPegawaiImportNotice('Gagal membaca file Excel/CSV daftar hadir.');
    }
    setTimeout(() => setPegawaiImportNotice(''), 4000);
    e.target.value = '';
  };

  const handleLogoUpload = (side: 'logoKiri' | 'logoKanan', file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfile((prev) => ({ ...prev, [side]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddSumberDana = () => {
    const newItem: SumberDanaConfig = {
      id: `sd_${Date.now()}`,
      nama: 'Lainnya',
      labelCustom: 'BOS Daerah / Sumber Lain',
      paguAnggaran: 0,
      saldoAwal: 0,
    };
    setSumberList((prev) => [...prev, newItem]);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_BOS_${profile.namaSekolah.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppWorkspaceState;
      if (parsed && parsed.activeYear && parsed.years) {
        onImportBackup(parsed);
        setSavedNotice('Cadangan data lintas tahun berhasil dipulihkan.');
        setTimeout(() => setSavedNotice(''), 3500);
      }
    } catch {
      setSavedNotice('Format file backup JSON tidak valid.');
    }
    e.target.value = '';
  };

  const availableYears = Object.keys(workspace.years)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {/* Multi-Year Selector & Backup */}
      <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-rose-500 p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Manajemen Tahun Anggaran &amp; Arsip Data</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-teal-700" />
              Unduh Backup JSON
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4 text-emerald-700" />
              Pulihkan Backup
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json"
              onChange={handleRestoreBackup}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              Pilih Tahun Anggaran Aktif
            </label>
            <div className="flex flex-wrap gap-2">
              {availableYears.map((yr) => {
                const isActive = yr === workspace.activeYear;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => onSwitchYear(yr)}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    TA {yr}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Buka Tahun Anggaran Baru (Tahun Berikutnya)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="number"
                min={2020}
                max={2050}
                value={newYearInput}
                onChange={(e) => setNewYearInput(e.target.value)}
                className="w-28 px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={() => {
                  const y = Number(newYearInput);
                  if (y >= 2020 && y <= 2050) {
                    onCreateYear(y, copyFromCurrent);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-4 h-4" />
                Buat Tahun {newYearInput}
              </button>
            </div>
            <label className="inline-flex items-center gap-2 mt-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={copyFromCurrent}
                onChange={(e) => setCopyFromCurrent(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Salin Profil Kop Sekolah, Pejabat, dan Master Sumber Dana dari TA {workspace.activeYear}
            </label>
          </div>
        </div>
      </div>

      {/* Live Preview Kop Surat Resmi */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h3 className="text-base font-bold text-slate-900">Pratinjau Kop Surat Resmi Sekolah</h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">TA {workspace.activeYear}</span>
        </div>

        <div className="bg-white border border-slate-300 rounded-lg p-6 overflow-x-auto">
          <div className="min-w-[620px] max-w-3xl mx-auto text-black font-serif">
            <div className="flex items-center justify-between gap-4 pb-3 border-b-[3px] border-black relative">
              <div className="w-20 h-20 flex items-center justify-center shrink-0">
                {profile.logoKiri ? (
                  <img
                    src={profile.logoKiri}
                    alt="Logo Daerah"
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <div className="w-16 h-16 border border-dashed border-slate-400 rounded flex items-center justify-center text-[10px] text-slate-400 text-center font-sans">
                    Logo Kiri
                  </div>
                )}
              </div>

              <div className="flex-1 text-center leading-tight">
                <div className="text-sm font-bold tracking-wide uppercase">{profile.kopBaris1}</div>
                <div className="text-base font-bold tracking-wide uppercase">{profile.kopBaris2}</div>
                <div className="text-lg font-extrabold tracking-wide uppercase mt-0.5">
                  {profile.namaSekolah}
                </div>
                <div className="text-xs mt-1">
                  {profile.alamat} {profile.kodePos ? `Kode Pos ${profile.kodePos}` : ''}
                </div>
                <div className="text-[11px] mt-0.5">
                  NPSN: {profile.npsn || '-'}
                  {profile.telepon ? ` · Telp: ${profile.telepon}` : ''}
                  {profile.email ? ` · Email: ${profile.email}` : ''}
                </div>
              </div>

              <div className="w-20 h-20 flex items-center justify-center shrink-0">
                {profile.logoKanan ? (
                  <img
                    src={profile.logoKanan}
                    alt="Logo Sekolah"
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <div className="w-16 h-16 border border-dashed border-slate-400 rounded flex items-center justify-center text-[10px] text-slate-400 text-center font-sans">
                    Logo Kanan
                  </div>
                )}
              </div>
            </div>
            <div className="border-b border-black mt-[2px]" />
          </div>
        </div>
      </div>

      {/* Form Identitas & Kop Sekolah */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 border-t-4 border-t-sky-500 p-6 space-y-5 shadow-xs">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <Building2 className="w-5 h-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-900">Identitas &amp; Kop Sekolah</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kop Baris 1 (Pemda / Yayasan)
              </label>
              <input
                type="text"
                value={profile.kopBaris1}
                onChange={(e) => setProfile({ ...profile, kopBaris1: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kop Baris 2 (Dinas / Instansi)
              </label>
              <input
                type="text"
                value={profile.kopBaris2}
                onChange={(e) => setProfile({ ...profile, kopBaris2: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Unit Organisasi (Surat Bukti Pengeluaran)
              </label>
              <input
                type="text"
                placeholder="1.01.0.00.0.00.01.0000"
                value={profile.unitOrganisasi ?? ''}
                onChange={(e) => setProfile({ ...profile, unitOrganisasi: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN</label>
              <input
                type="text"
                value={profile.npsn}
                onChange={(e) => setProfile({ ...profile, npsn: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
              <input
                type="text"
                value={profile.namaSekolah}
                onChange={(e) => setProfile({ ...profile, namaSekolah: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap Sekolah</label>
              <input
                type="text"
                value={profile.alamat}
                onChange={(e) => setProfile({ ...profile, alamat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kabupaten / Kota (untuk tempat tanda tangan)</label>
              <input
                type="text"
                value={profile.kabupatenKota}
                onChange={(e) => setProfile({ ...profile, kabupatenKota: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Pos</label>
              <input
                type="text"
                value={profile.kodePos}
                onChange={(e) => setProfile({ ...profile, kodePos: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telepon</label>
              <input
                type="text"
                value={profile.telepon}
                onChange={(e) => setProfile({ ...profile, telepon: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Sekolah</label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">Logo Kiri (Pemda / Dinas)</span>
                {profile.logoKiri && (
                  <button
                    type="button"
                    onClick={() => setProfile({ ...profile, logoKiri: '' })}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <label className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-50">
                <ImagePlus className="w-4 h-4 text-teal-700" />
                <span>Pilih Gambar Logo Kiri</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleLogoUpload('logoKiri', e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            </div>

            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">Logo Kanan (Sekolah / Tut Wuri)</span>
                {profile.logoKanan && (
                  <button
                    type="button"
                    onClick={() => setProfile({ ...profile, logoKanan: '' })}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <label className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-50">
                <ImagePlus className="w-4 h-4 text-teal-700" />
                <span>Pilih Gambar Logo Kanan</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleLogoUpload('logoKanan', e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Pejabat Penandatangan */}
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-violet-500 p-6 space-y-4 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            Pejabat Penandatangan SPJ
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kepala Sekolah</label>
            <input
              type="text"
              value={profile.kepalaSekolahNama}
              onChange={(e) => setProfile({ ...profile, kepalaSekolahNama: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Kepala Sekolah</label>
            <input
              type="text"
              value={profile.kepalaSekolahNip}
              onChange={(e) => setProfile({ ...profile, kepalaSekolahNip: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Bendahara BOS</label>
            <input
              type="text"
              value={profile.bendaharaNama}
              onChange={(e) => setProfile({ ...profile, bendaharaNama: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Bendahara BOS</label>
            <input
              type="text"
              value={profile.bendaharaNip}
              onChange={(e) => setProfile({ ...profile, bendaharaNip: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pengurus / Pemeriksa Barang (BAPB)
            </label>
            <input
              type="text"
              value={profile.pengurusBarangNama}
              onChange={(e) => setProfile({ ...profile, pengurusBarangNama: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Pengurus Barang</label>
            <input
              type="text"
              value={profile.pengurusBarangNip}
              onChange={(e) => setProfile({ ...profile, pengurusBarangNip: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>
      </div>

      {/* Sumber Dana Config */}
      <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900">Sumber Dana Tahun Anggaran {workspace.activeYear}</h3>
          </div>
          <button
            type="button"
            onClick={handleAddSumberDana}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Sumber Dana Lainnya
          </button>
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-4">Kategori Sumber Dana</th>
                <th className="py-2.5 pr-4">Nama / Keterangan Khusus</th>
                <th className="py-2.5 pr-4 text-right">Pagu Anggaran (Rp)</th>
                <th className="py-2.5 pr-4 text-right">Saldo Awal / SiLPA (Rp)</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sumberList.map((sd, idx) => (
                <tr key={sd.id}>
                  <td className="py-3 pr-4">
                    <select
                      value={sd.nama}
                      onChange={(e) => {
                        const updated = [...sumberList];
                        updated[idx] = { ...sd, nama: e.target.value as SumberDanaType };
                        setSumberList(updated);
                      }}
                      className="px-2.5 py-1.5 text-sm font-medium border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Reguler">Reguler</option>
                      <option value="Kinerja">Kinerja</option>
                      <option value="SiLPA Kinerja">SiLPA Kinerja</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      type="text"
                      placeholder={sd.nama === 'Lainnya' ? 'Contoh: BOSDA / Hibah' : 'Opsional'}
                      value={sd.labelCustom ?? ''}
                      onChange={(e) => {
                        const updated = [...sumberList];
                        updated[idx] = { ...sd, labelCustom: e.target.value };
                        setSumberList(updated);
                      }}
                      className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      type="number"
                      min={0}
                      value={sd.paguAnggaran}
                      onChange={(e) => {
                        const updated = [...sumberList];
                        updated[idx] = { ...sd, paguAnggaran: Number(e.target.value) || 0 };
                        setSumberList(updated);
                      }}
                      className="w-full text-right font-mono tabular-nums px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      type="number"
                      min={0}
                      value={sd.saldoAwal}
                      onChange={(e) => {
                        const updated = [...sumberList];
                        updated[idx] = { ...sd, saldoAwal: Number(e.target.value) || 0 };
                        setSumberList(updated);
                      }}
                      className="w-full text-right font-mono tabular-nums px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td className="py-3 text-right">
                    {sumberList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSumberList(sumberList.filter((item) => item.id !== sd.id))}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                        title="Hapus sumber dana"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold">
                <td colSpan={2} className="py-2.5 px-3 text-xs text-slate-600">
                  Total Pagu & Saldo Awal TA {workspace.activeYear}
                </td>
                <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-900">
                  {formatRupiah(sumberList.reduce((acc, s) => acc + s.paguAnggaran, 0))}
                </td>
                <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-900">
                  {formatRupiah(sumberList.reduce((acc, s) => acc + s.saldoAwal, 0))}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-5 pt-4 border-t border-slate-100">
          <div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <Check className="w-4 h-4" />
                {savedNotice}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleSaveAll}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0"
          >
            <Check className="w-4 h-4" />
            Simpan Semua Profil &amp; Master Data
          </button>
        </div>
      </div>

      {/* Master Daftar Nama (Daftar Hadir / Surat Tugas / Honor) & Master Rekanan */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Master Daftar Hadir / Pegawai */}
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-indigo-500 p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">Master Nama Daftar Hadir &amp; Pegawai</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadPegawaiTemplateExcel(profile.namaSekolah)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-teal-700" />
                Template
              </button>
              <button
                type="button"
                onClick={() => pegawaiFileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Import File
              </button>
              <input
                ref={pegawaiFileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportPegawaiFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() =>
                  setPegawaiList((prev) => [
                    ...prev,
                    {
                      id: `peg_${Date.now()}`,
                      nama: '',
                      jabatan: 'Guru',
                      nipGolongan: '',
                      instansi: profile.namaSekolah,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Nama
              </button>
            </div>
          </div>

          {pegawaiImportNotice && (
            <div className="px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              {pegawaiImportNotice}
            </div>
          )}

          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {pegawaiList.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada master nama daftar hadir.</p>
            ) : (
              pegawaiList.map((peg, idx) => (
                <div key={peg.id} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <input
                    type="text"
                    placeholder="Nama Lengkap"
                    value={peg.nama}
                    onChange={(e) => {
                      const next = [...pegawaiList];
                      next[idx] = { ...peg, nama: e.target.value };
                      setPegawaiList(next);
                    }}
                    className="col-span-4 px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="text"
                    placeholder="Jabatan"
                    value={peg.jabatan}
                    onChange={(e) => {
                      const next = [...pegawaiList];
                      next[idx] = { ...peg, jabatan: e.target.value };
                      setPegawaiList(next);
                    }}
                    className="col-span-3 px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="text"
                    placeholder="NIP / Golongan"
                    value={peg.nipGolongan ?? ''}
                    onChange={(e) => {
                      const next = [...pegawaiList];
                      next[idx] = { ...peg, nipGolongan: e.target.value };
                      setPegawaiList(next);
                    }}
                    className="col-span-4 px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = pegawaiList.filter((p) => p.id !== peg.id);
                      setPegawaiList(next);
                      onUpdateMasterPegawai(next);
                    }}
                    className="col-span-1 p-1 text-slate-400 hover:text-rose-600 justify-self-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleSaveAll}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Simpan Master Daftar Hadir
            </button>
          </div>
        </div>

        {/* Master Rekanan / Toko */}
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-amber-500 p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Store className="w-5 h-5 text-amber-600" />
              <h3 className="text-base font-bold text-slate-900">Master Nama Rekanan &amp; Toko</h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setRekananList((prev) => [
                  ...prev,
                  {
                    id: `rek_${Date.now()}`,
                    nama: '',
                    alamat: '',
                    npwp: '',
                    bank: '',
                    rekening: '',
                    telepon: '',
                  },
                ])
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Rekanan
            </button>
          </div>

          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {rekananList.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada master rekanan atau toko.</p>
            ) : (
              rekananList.map((rek, idx) => (
                <div key={rek.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Nama Toko / Rekanan"
                      value={rek.nama}
                      onChange={(e) => {
                        const next = [...rekananList];
                        next[idx] = { ...rek, nama: e.target.value };
                        setRekananList(next);
                      }}
                      className="col-span-5 px-2 py-1 text-xs bg-white border border-slate-300 rounded font-medium"
                    />
                    <input
                      type="text"
                      placeholder="Alamat"
                      value={rek.alamat ?? ''}
                      onChange={(e) => {
                        const next = [...rekananList];
                        next[idx] = { ...rek, alamat: e.target.value };
                        setRekananList(next);
                      }}
                      className="col-span-6 px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = rekananList.filter((r) => r.id !== rek.id);
                        setRekananList(next);
                        onUpdateMasterRekanan(next);
                      }}
                      className="col-span-1 p-1 text-slate-400 hover:text-rose-600 justify-self-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="NPWP"
                      value={rek.npwp ?? ''}
                      onChange={(e) => {
                        const next = [...rekananList];
                        next[idx] = { ...rek, npwp: e.target.value };
                        setRekananList(next);
                      }}
                      className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
                    />
                    <input
                      type="text"
                      placeholder="Nama Bank"
                      value={rek.bank ?? ''}
                      onChange={(e) => {
                        const next = [...rekananList];
                        next[idx] = { ...rek, bank: e.target.value };
                        setRekananList(next);
                      }}
                      className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                    />
                    <input
                      type="text"
                      placeholder="No. Rekening"
                      value={rek.rekening ?? ''}
                      onChange={(e) => {
                        const next = [...rekananList];
                        next[idx] = { ...rek, rekening: e.target.value };
                        setRekananList(next);
                      }}
                      className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
                    />
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleSaveAll}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
            >
              Simpan Master Rekanan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
