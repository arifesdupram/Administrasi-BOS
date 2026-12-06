import React, { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { BkuTransaction, RkasItem, SumberDanaType } from '../types/bos';
import { formatRupiah } from '../utils/formatters';
import { downloadRkasTemplateExcel, parseRkasExcelFile } from '../utils/excelHelper';

interface RkasTrackerViewProps {
  tahunAktif: number;
  rkasItems: RkasItem[];
  transactions: BkuTransaction[];
  onImportRkas: (
    items: RkasItem[],
    replaceMode: boolean,
    replaceSumberDana?: SumberDanaType | 'all'
  ) => void;
  onDeleteRkasItem: (id: string) => void;
}

const SUMBER_TABS: Array<{ id: 'all' | SumberDanaType; label: string }> = [
  { id: 'all', label: 'Semua Sumber Dana' },
  { id: 'Reguler', label: 'BOS Reguler' },
  { id: 'Kinerja', label: 'BOS Kinerja' },
  { id: 'SiLPA Kinerja', label: 'SiLPA Kinerja' },
  { id: 'Lainnya', label: 'Lainnya' },
];

export const RkasTrackerView: React.FC<RkasTrackerViewProps> = ({
  tahunAktif,
  rkasItems,
  transactions,
  onImportRkas,
  onDeleteRkasItem,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importSumber, setImportSumber] = useState<'auto' | SumberDanaType>('auto');
  const [replaceSameSource, setReplaceSameSource] = useState(true);
  const [activeSumberFilter, setActiveSumberFilter] = useState<'all' | SumberDanaType>('all');
  const [notice, setNotice] = useState('');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const items = await parseRkasExcelFile(file, importSumber);
      if (items.length > 0) {
        const importedSources = new Set(items.map((i) => i.sumberDana));
        const targetReplace: SumberDanaType | 'all' | undefined =
          importSumber !== 'auto'
            ? importSumber
            : importedSources.size === 1
              ? Array.from(importedSources)[0]
              : 'all';

        onImportRkas(items, replaceSameSource, targetReplace);
        setNotice(`Berhasil mengimpor ${items.length} pos RKAS.`);
      } else {
        setNotice('File RKAS kosong atau tidak terbaca.');
      }
    } catch {
      setNotice('Gagal membaca file Excel RKAS.');
    }
    e.target.value = '';
  };

  const getRealisasi = (rkas: RkasItem, sem?: 1 | 2) => {
    return transactions
      .filter((t) => {
        if (t.jenisTransaksi !== 'Belanja') return false;
        if (t.sumberDana !== rkas.sumberDana) return false;
        if (sem && t.semester !== sem) return false;
        const matchKegiatan =
          rkas.kodeKegiatan &&
          rkas.kodeKegiatan !== '-' &&
          t.kodeKegiatan.trim() === rkas.kodeKegiatan.trim();
        const matchRekening =
          rkas.kodeRekening &&
          rkas.kodeRekening !== '-' &&
          t.kodeRekening.trim() === rkas.kodeRekening.trim();
        return matchKegiatan || matchRekening;
      })
      .reduce((acc, t) => acc + t.totalBruto, 0);
  };

  const visibleItems = rkasItems.filter(
    (r) => activeSumberFilter === 'all' || r.sumberDana === activeSumberFilter
  );

  const totalPaguVisible = visibleItems.reduce((acc, r) => acc + r.totalAnggaran, 0);
  const totalRealVisible = visibleItems.reduce((acc, r) => acc + getRealisasi(r), 0);

  const sumberSummaries = (['Reguler', 'Kinerja', 'SiLPA Kinerja', 'Lainnya'] as SumberDanaType[])
    .map((sd) => {
      const list = rkasItems.filter((r) => r.sumberDana === sd);
      const pagu = list.reduce((a, b) => a + b.totalAnggaran, 0);
      const real = list.reduce((a, b) => a + getRealisasi(b), 0);
      return { sd, count: list.length, pagu, real };
    })
    .filter((s) => s.count > 0);

  const SUMBER_CARD_THEME: Record<SumberDanaType, string> = {
    Reguler: 'from-white to-sky-50/80 border-sky-200 border-t-4 border-t-sky-500',
    Kinerja: 'from-white to-emerald-50/80 border-emerald-200 border-t-4 border-t-emerald-500',
    'SiLPA Kinerja': 'from-white to-amber-50/80 border-amber-200 border-t-4 border-t-amber-500',
    Lainnya: 'from-white to-violet-50/80 border-violet-200 border-t-4 border-t-violet-500',
  };

  return (
    <div className="space-y-5">
      {/* Header & Multi-Source Import Bar */}
      <div className="bg-white rounded-xl border border-amber-200/70 border-t-4 border-t-amber-500 p-5 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">
            RKAS &amp; Realisasi Anggaran (TA {tahunAktif})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={importSumber}
              onChange={(e) => setImportSumber(e.target.value as 'auto' | SumberDanaType)}
              title="Pilih sumber dana untuk file RKAS yang akan diimpor"
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50 text-slate-700"
            >
              <option value="auto">Sumber Dana: Otomatis dari Excel</option>
              <option value="Reguler">Tandai Sebagai: BOS Reguler</option>
              <option value="Kinerja">Tandai Sebagai: BOS Kinerja</option>
              <option value="SiLPA Kinerja">Tandai Sebagai: SiLPA Kinerja</option>
              <option value="Lainnya">Tandai Sebagai: Lainnya</option>
            </select>
            <button
              type="button"
              onClick={() => downloadRkasTemplateExcel(tahunAktif)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-teal-700" />
              Template Excel RKAS
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 rounded-lg shadow-xs whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              Import RKAS Excel
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleUpload}
              className="hidden"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={replaceSameSource}
              onChange={(e) => setReplaceSameSource(e.target.checked)}
              className="rounded border-slate-300 text-teal-700"
            />
            Perbarui RKAS pada sumber dana yang sama (sumber dana lain tetap tersimpan)
          </label>
          {notice && <span className="font-semibold text-emerald-700">{notice}</span>}
        </div>
      </div>

      {/* Ringkasan Multi-Sumber Dana */}
      {sumberSummaries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sumberSummaries.map((item) => (
            <button
              key={item.sd}
              type="button"
              onClick={() =>
                setActiveSumberFilter((prev) => (prev === item.sd ? 'all' : item.sd))
              }
              className={`text-left bg-gradient-to-br rounded-xl border px-4 py-3 transition-all shadow-xs ${
                SUMBER_CARD_THEME[item.sd]
              } ${
                activeSumberFilter === item.sd
                  ? 'ring-2 ring-teal-500/40'
                  : 'hover:opacity-95'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">{item.sd}</span>
                <span className="font-mono text-slate-600 bg-white/80 px-1.5 py-0.5 rounded">{item.count} pos</span>
              </div>
              <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-1.5">
                {formatRupiah(item.pagu)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-emerald-700 font-semibold mt-0.5">
                Realisasi: {formatRupiah(item.real)}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Sumber Dana Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200/90 rounded-xl p-2 shadow-xs">
        {SUMBER_TABS.map((tab) => {
          const count =
            tab.id === 'all'
              ? rkasItems.length
              : rkasItems.filter((r) => r.sumberDana === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSumberFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeSumberFilter === tab.id
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* RKAS Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4 text-left">Kode Kegiatan · Rekening</th>
                <th className="py-3 px-4 text-left">Uraian RKAS · Sumber Dana</th>
                <th className="py-3 px-4 text-right">Tahap 1</th>
                <th className="py-3 px-4 text-right">Tahap 2</th>
                <th className="py-3 px-4 text-right">Total Pagu</th>
                <th className="py-3 px-4 text-right">Realisasi BKU</th>
                <th className="py-3 px-4 text-right">Sisa Anggaran</th>
                <th className="py-3 px-4 text-center w-36">Serapan</th>
                <th className="py-3 px-4 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-sm text-slate-500">
                    Belum ada data RKAS pada filter sumber dana ini.
                  </td>
                </tr>
              ) : (
                visibleItems.map((r) => {
                  const realisasi = getRealisasi(r);
                  const sisa = r.totalAnggaran - realisasi;
                  const pct =
                    r.totalAnggaran > 0
                      ? Math.min(100, Math.round((realisasi / r.totalAnggaran) * 100))
                      : 0;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-slate-800">
                          {r.kodeKegiatan}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">{r.kodeRekening}</div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-800 text-xs sm:text-sm">
                          {r.uraian}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.namaKegiatan} ·{' '}
                          <strong className="text-teal-700">{r.sumberDana}</strong>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap align-top">
                        {formatRupiah(r.tahap1)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap align-top">
                        {formatRupiah(r.tahap2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap align-top">
                        {formatRupiah(r.totalAnggaran)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap align-top">
                        {formatRupiah(realisasi)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap align-top ${
                          sisa < 0 ? 'text-rose-600' : 'text-slate-700'
                        }`}
                      >
                        {formatRupiah(sisa)}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span>{pct}%</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              sisa < 0
                                ? 'bg-gradient-to-r from-rose-500 to-red-600'
                                : 'bg-gradient-to-r from-teal-500 to-emerald-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center align-top">
                        <button
                          type="button"
                          onClick={() => onDeleteRkasItem(r.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {visibleItems.length > 0 && (
              <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-800">
                <tr>
                  <td colSpan={4} className="py-3 px-4">
                    Total Anggaran ({visibleItems.length} Pos)
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(totalPaguVisible)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {formatRupiah(totalRealVisible)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(totalPaguVisible - totalRealVisible)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
