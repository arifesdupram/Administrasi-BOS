import React, { useEffect, useState } from 'react';
import {
  Building2,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import {
  AppWorkspaceState,
  BkuTransaction,
  FiscalYearData,
  MasterPegawai,
  MasterRekanan,
  RkasItem,
  SchoolProfile,
  SumberDanaConfig,
  SumberDanaType,
} from './types/bos';
import { createInitialWorkspaceState, createSampleYearData } from './data/defaultData';
import { BULAN_NAMES } from './utils/formatters';
import { DashboardView } from './components/DashboardView';
import { BkuLedgerView } from './components/BkuLedgerView';
import { RkasTrackerView } from './components/RkasTrackerView';
import { PrintStudioMode, PrintStudioView } from './components/PrintStudioView';
import { SchoolProfileView } from './components/SchoolProfileView';
import { TransactionModal } from './components/TransactionModal';

const STORAGE_KEY = 'si_spj_bos_workspace_v1';

type ActiveTab = 'dashboard' | 'bku' | 'rkas' | 'print' | 'profile';

function loadWorkspace(): AppWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppWorkspaceState;
      if (parsed && parsed.activeYear && parsed.years && parsed.years[parsed.activeYear]) {
        const hydratedYears: Record<number, FiscalYearData> = {};
        for (const [k, yr] of Object.entries(parsed.years)) {
          const sample = createSampleYearData(yr.tahun, yr.schoolProfile);
          hydratedYears[Number(k)] = {
            ...yr,
            masterPegawai: yr.masterPegawai ?? sample.masterPegawai,
            masterRekanan: yr.masterRekanan ?? sample.masterRekanan,
            lockedMonths: yr.lockedMonths ?? [],
          };
        }
        return { ...parsed, years: hydratedYears };
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return createInitialWorkspaceState();
}

export default function App() {
  const [workspace, setWorkspace] = useState<AppWorkspaceState>(loadWorkspace);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [filterSemester, setFilterSemester] = useState<'all' | 1 | 2>('all');
  const [filterMonth, setFilterMonth] = useState<'all' | number>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrx, setEditingTrx] = useState<BkuTransaction | null>(null);

  const [printTrxId, setPrintTrxId] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<PrintStudioMode>('spj');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore quota errors if very large logos uploaded
    }
  }, [workspace]);

  const activeYearData: FiscalYearData =
    workspace.years[workspace.activeYear] ?? createSampleYearData(workspace.activeYear);

  const updateYearData = (updater: (prev: FiscalYearData) => FiscalYearData) => {
    setWorkspace((prev) => {
      const curr = prev.years[prev.activeYear] ?? createSampleYearData(prev.activeYear);
      return {
        ...prev,
        years: {
          ...prev.years,
          [prev.activeYear]: updater(curr),
        },
      };
    });
  };

  const handleSaveTransaction = (trx: BkuTransaction) => {
    const locked = activeYearData.lockedMonths ?? [];
    const existing = activeYearData.transactions.find((t) => t.id === trx.id);
    if (locked.includes(trx.bulan) || (existing && locked.includes(existing.bulan))) {
      // Pada bulan yang dikunci (Tutup Buku), hanya izinkan ubah pilihan lampiran cetak untuk keperluan print
      if (
        existing &&
        existing.bulan === trx.bulan &&
        existing.tanggal === trx.tanggal &&
        existing.totalBruto === trx.totalBruto &&
        existing.totalNetto === trx.totalNetto &&
        existing.jenisTransaksi === trx.jenisTransaksi &&
        existing.sumberDana === trx.sumberDana &&
        existing.items.length === trx.items.length
      ) {
        updateYearData((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === trx.id ? { ...t, selectedLampiran: trx.selectedLampiran } : t
          ),
        }));
      }
      return;
    }
    updateYearData((prev) => {
      const exists = prev.transactions.some((t) => t.id === trx.id);
      const nextTransactions = exists
        ? prev.transactions.map((t) => (t.id === trx.id ? trx : t))
        : [...prev.transactions, trx];
      return { ...prev, transactions: nextTransactions };
    });
    setModalOpen(false);
    setEditingTrx(null);
  };

  const handleUpdateTransactionsBatch = (updatedList: BkuTransaction[]) => {
    const byId = new Map(updatedList.map((t) => [t.id, t]));
    updateYearData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => byId.get(t.id) ?? t),
    }));
  };

  const handleQuickUpdateTransaction = (trx: BkuTransaction) => {
    const locked = activeYearData.lockedMonths ?? [];
    if (locked.includes(trx.bulan)) return;
    updateYearData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === trx.id ? trx : t)),
    }));
  };

  const handleDeleteTransaction = (id: string) => {
    const locked = activeYearData.lockedMonths ?? [];
    const target = activeYearData.transactions.find((t) => t.id === id);
    if (target && locked.includes(target.bulan)) return;
    updateYearData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  const handleImportTransactions = (imported: BkuTransaction[], replaceMode: boolean) => {
    updateYearData((prev) => {
      const lockedSet = new Set(prev.lockedMonths ?? []);
      const safeImported = imported.filter((t) => !lockedSet.has(t.bulan));
      if (!replaceMode) {
        return { ...prev, transactions: [...prev.transactions, ...safeImported] };
      }
      const preservedLocked = prev.transactions.filter((t) => lockedSet.has(t.bulan));
      return { ...prev, transactions: [...preservedLocked, ...safeImported] };
    });
  };

  const handleToggleLockMonths = (months: number[], lock: boolean) => {
    updateYearData((prev) => {
      const current = new Set(prev.lockedMonths ?? []);
      months.forEach((m) => (lock ? current.add(m) : current.delete(m)));
      return {
        ...prev,
        lockedMonths: Array.from(current).sort((a, b) => a - b),
      };
    });
  };

  const handleImportRkas = (
    items: RkasItem[],
    replaceMode: boolean,
    replaceSumberDana?: SumberDanaType | 'all'
  ) => {
    updateYearData((prev) => {
      if (!replaceMode) {
        return { ...prev, rkasItems: [...prev.rkasItems, ...items] };
      }
      if (!replaceSumberDana || replaceSumberDana === 'all') {
        return { ...prev, rkasItems: items };
      }
      const preserved = prev.rkasItems.filter((r) => r.sumberDana !== replaceSumberDana);
      return { ...prev, rkasItems: [...preserved, ...items] };
    });
  };

  const handleDeleteRkasItem = (id: string) => {
    updateYearData((prev) => ({
      ...prev,
      rkasItems: prev.rkasItems.filter((r) => r.id !== id),
    }));
  };

  const handleUpdateProfile = (profile: SchoolProfile) => {
    updateYearData((prev) => ({ ...prev, schoolProfile: profile }));
  };

  const handleUpdateSumberDana = (list: SumberDanaConfig[]) => {
    updateYearData((prev) => ({ ...prev, sumberDanaList: list }));
  };

  const handleUpdateMasterPegawai = (list: MasterPegawai[]) => {
    updateYearData((prev) => ({ ...prev, masterPegawai: list }));
  };

  const handleUpdateMasterRekanan = (list: MasterRekanan[]) => {
    updateYearData((prev) => ({ ...prev, masterRekanan: list }));
  };

  const handleSwitchYear = (year: number) => {
    setWorkspace((prev) => ({ ...prev, activeYear: year }));
    setFilterMonth('all');
    setFilterSemester('all');
    setPrintTrxId(null);
  };

  const handleCreateYear = (year: number, copyProfileAndSumber: boolean) => {
    setWorkspace((prev) => {
      if (prev.years[year]) {
        return { ...prev, activeYear: year };
      }
      const current = prev.years[prev.activeYear];
      const fresh: FiscalYearData = copyProfileAndSumber && current
        ? {
            tahun: year,
            schoolProfile: { ...current.schoolProfile },
            sumberDanaList: current.sumberDanaList.map((s) => ({ ...s })),
            masterPegawai: (current.masterPegawai ?? []).map((p) => ({ ...p })),
            masterRekanan: (current.masterRekanan ?? []).map((r) => ({ ...r })),
            rkasItems: [],
            transactions: [],
            lockedMonths: [],
          }
        : createSampleYearData(year);
      return {
        activeYear: year,
        years: {
          ...prev.years,
          [year]: fresh,
        },
      };
    });
    setFilterMonth('all');
    setFilterSemester('all');
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
  }[] = [
    { id: 'dashboard', label: 'Ringkasan Dana', icon: LayoutDashboard, iconColor: 'text-sky-600' },
    { id: 'bku', label: 'BKU & Impor Excel', icon: FileSpreadsheet, iconColor: 'text-emerald-600' },
    { id: 'rkas', label: 'RKAS & Pagu', icon: ClipboardList, iconColor: 'text-amber-600' },
    { id: 'print', label: 'Studio Cetak SPJ', icon: Printer, iconColor: 'text-violet-600' },
    { id: 'profile', label: 'Profil Kop & Tahun', icon: Building2, iconColor: 'text-rose-600' },
  ];

  const availableYears = Object.keys(workspace.years)
    .map(Number)
    .sort((a, b) => a - b);

  const tabTitles: Record<ActiveTab, string> = {
    dashboard: 'Ringkasan Dana BOS',
    bku: 'Buku Kas Umum & Impor Excel',
    rkas: 'RKAS & Realisasi Pagu',
    print: 'Studio Cetak SPJ & Laporan',
    profile: 'Profil Sekolah, Kop & Tahun Anggaran',
  };

  const periodBadgeText =
    filterMonth !== 'all'
      ? BULAN_NAMES[filterMonth - 1]
      : filterSemester !== 'all'
        ? `Semester ${filterSemester}`
        : 'Tahunan';

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-teal-50/40 to-sky-50/45 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="no-print fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-[260px] shrink-0 bg-white/95 backdrop-blur-sm border-r border-teal-100 flex flex-col justify-between transition-transform duration-200 shadow-xs ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-600 via-emerald-600 to-sky-600 text-white font-extrabold text-sm flex items-center justify-center shadow-sm">
                SB
              </div>
              <div>
                <span className="block text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap leading-none">
                  SI-SPJ BOS
                </span>
                <span className="block text-[10px] font-semibold text-teal-700 mt-1">
                  Keuangan &amp; Cetak SPJ
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Year Switcher */}
          <div className="p-3 rounded-xl bg-gradient-to-br from-teal-50 via-emerald-50/70 to-sky-50 border border-teal-200/70">
            <label className="block text-[11px] font-semibold text-teal-800 mb-1">
              Tahun Anggaran Aktif
            </label>
            <select
              value={workspace.activeYear}
              onChange={(e) => handleSwitchYear(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-sm font-bold font-mono tabular-nums bg-white border border-teal-200 rounded-lg text-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  TA {yr}
                </option>
              ))}
            </select>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-teal-50/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.iconColor}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* School Summary in Sidebar Footer */}
        <div className="m-3 p-3.5 rounded-xl bg-gradient-to-br from-slate-50 to-teal-50/60 border border-teal-100 text-xs">
          <div className="font-bold text-slate-800 truncate">{activeYearData.schoolProfile.namaSekolah}</div>
          <div className="text-teal-700 font-mono font-semibold mt-0.5">
            NPSN {activeYearData.schoolProfile.npsn || '-'}
          </div>
          <div className="text-slate-500 mt-1 truncate">
            Bendahara: {activeYearData.schoolProfile.bendaharaNama}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-teal-100 px-4 sm:px-6 py-3">
          <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-200/80 hidden sm:inline whitespace-nowrap">
                  TA {workspace.activeYear}
                </span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <h2 className="font-bold text-slate-900 truncate">{tabTitles[activeTab]}</h2>
                <span className="text-slate-300 hidden md:inline">·</span>
                <span className="text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200/70 px-2 py-0.5 rounded-md hidden md:inline whitespace-nowrap">
                  {periodBadgeText}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingTrx(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Transaksi Baru
              </button>
            </div>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6">
          <div className="max-w-[1280px] mx-auto">
            {activeTab === 'dashboard' && (
              <DashboardView
                yearData={activeYearData}
                filterSemester={filterSemester}
                filterMonth={filterMonth}
                onSelectMonth={(m) => {
                  setFilterMonth(m);
                  setFilterSemester(m <= 6 ? 1 : 2);
                }}
                onSelectSemester={(s) => {
                  setFilterSemester(s);
                  setFilterMonth('all');
                }}
                onNavigate={(tab) => setActiveTab(tab)}
                onOpenPrintTransaction={(id) => {
                  setPrintTrxId(id);
                  setPrintMode('spj');
                  setActiveTab('print');
                }}
              />
            )}

            {activeTab === 'bku' && (
              <BkuLedgerView
                tahunAktif={workspace.activeYear}
                alamatSekolah={activeYearData.schoolProfile.alamat}
                sumberDanaList={activeYearData.sumberDanaList}
                transactions={activeYearData.transactions}
                rkasItems={activeYearData.rkasItems}
                lockedMonths={activeYearData.lockedMonths ?? []}
                filterSemester={filterSemester}
                filterMonth={filterMonth}
                onChangeSemester={setFilterSemester}
                onChangeMonth={setFilterMonth}
                onToggleLockMonths={handleToggleLockMonths}
                onAddTransaction={() => {
                  setEditingTrx(null);
                  setModalOpen(true);
                }}
                onEditTransaction={(trx) => {
                  setEditingTrx(trx);
                  setModalOpen(true);
                }}
                onDeleteTransaction={handleDeleteTransaction}
                onImportTransactions={handleImportTransactions}
                onQuickUpdateTransaction={handleQuickUpdateTransaction}
                onPrintTransaction={(id) => {
                  setPrintTrxId(id);
                  setPrintMode('spj');
                  setActiveTab('print');
                }}
              />
            )}

            {activeTab === 'rkas' && (
              <RkasTrackerView
                tahunAktif={workspace.activeYear}
                rkasItems={activeYearData.rkasItems}
                transactions={activeYearData.transactions}
                onImportRkas={handleImportRkas}
                onDeleteRkasItem={handleDeleteRkasItem}
              />
            )}

            {activeTab === 'print' && (
              <PrintStudioView
                yearData={activeYearData}
                selectedTransactionId={printTrxId}
                filterSemester={filterSemester}
                filterMonth={filterMonth}
                initialMode={printMode}
                onSelectTransactionId={setPrintTrxId}
                onUpdateTransaction={handleSaveTransaction}
                onUpdateTransactionsBatch={handleUpdateTransactionsBatch}
                onChangeSemester={setFilterSemester}
                onChangeMonth={setFilterMonth}
              />
            )}

            {activeTab === 'profile' && (
              <SchoolProfileView
                workspace={workspace}
                onUpdateProfile={handleUpdateProfile}
                onUpdateSumberDana={handleUpdateSumberDana}
                onUpdateMasterPegawai={handleUpdateMasterPegawai}
                onUpdateMasterRekanan={handleUpdateMasterRekanan}
                onSwitchYear={handleSwitchYear}
                onCreateYear={handleCreateYear}
                onImportBackup={(data) => setWorkspace(data)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Add/Edit Transaction Modal */}
      {modalOpen && (
        <TransactionModal
          isOpen={modalOpen}
          tahunAktif={workspace.activeYear}
          schoolProfile={activeYearData.schoolProfile}
          rkasItems={activeYearData.rkasItems}
          masterPegawai={activeYearData.masterPegawai ?? createSampleYearData(workspace.activeYear).masterPegawai ?? []}
          masterRekanan={activeYearData.masterRekanan ?? createSampleYearData(workspace.activeYear).masterRekanan ?? []}
          existingTransactions={activeYearData.transactions}
          lockedMonths={activeYearData.lockedMonths ?? []}
          initialTransaction={editingTrx}
          onClose={() => {
            setModalOpen(false);
            setEditingTrx(null);
          }}
          onSave={handleSaveTransaction}
          onQuickAddRekanan={(rek) => {
            const current = activeYearData.masterRekanan ?? createSampleYearData(workspace.activeYear).masterRekanan ?? [];
            handleUpdateMasterRekanan([...current, rek]);
          }}
          onQuickAddPegawai={(peg) => {
            const current = activeYearData.masterPegawai ?? createSampleYearData(workspace.activeYear).masterPegawai ?? [];
            handleUpdateMasterPegawai([...current, peg]);
          }}
        />
      )}
    </div>
  );
}
