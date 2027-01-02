'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareWarning,
  Phone,
  Plus,
  Receipt,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  CONCERN_CATEGORIES,
  EVENT_OPTIONS,
  formatINR,
  formatMonth,
} from '@/lib/format';
import { LoginScreen } from './LoginScreen';
import { Pagination, paginateItems } from './Pagination';
import {
  AnnouncementModal,
  ChangePasswordModal,
  ConcernDrawer,
  CorpusFundModal,
  EventContributionModal,
  EventExpenseModal,
  ExpenseModal,
  ExportExcelModal,
  MaintenanceModal,
  MemberModal,
  PasswordModal,
  RequestModal,
  ServiceModal,
  WorkerModal,
} from './PortalModals';
import type {
  Announcement,
  Concern,
  ConcernStatus,
  CorpusFund,
  EventContribution,
  EventExpense,
  EventName,
  Expense,
  MaintenanceRecord,
  PaymentStatus,
  PortalUser,
  ServiceSchedule,
  UserRole,
  Worker,
} from '@/types/portal';

interface PortalData {
  user: PortalUser;
  members: PortalUser[];
  admins: PortalUser[];
  maintenanceRecords: MaintenanceRecord[];
  concerns: Concern[];
  expenses: Expense[];
  corpusFund: CorpusFund;
  workers: Worker[];
  announcements: Announcement[];
  services: ServiceSchedule[];
  eventContributions: EventContribution[];
  eventExpenses: EventExpense[];
}

export function PortalApp() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PortalData | null>(null);
  const [toast, setToast] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('overviewSection');

  // Maintenance & Event filters + pagination
  const [maintMonthFilter, setMaintMonthFilter] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventName>(EVENT_OPTIONS[0]);
  const [maintPage, setMaintPage] = useState(1);
  const [accountsPage, setAccountsPage] = useState(1);
  const [eventContribPage, setEventContribPage] = useState(1);
  const [eventExpPage, setEventExpPage] = useState(1);
  const [concernsPage, setConcernsPage] = useState(1);
  const [expensesPage, setExpensesPage] = useState(1);
  const [workersPage, setWorkersPage] = useState(1);
  const [announcementsPage, setAnnouncementsPage] = useState(1);
  const [servicesPage, setServicesPage] = useState(1);

  // Concern filters
  const [concernSearch, setConcernSearch] = useState('');
  const [concernCategoryFilter, setConcernCategoryFilter] = useState('All');
  const [concernStatusFilter, setConcernStatusFilter] = useState('All');

  // Modals / Drawer state
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [activeDrawerId, setActiveDrawerId] = useState<string | null>(null);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberDefaultRole, setMemberDefaultRole] = useState<UserRole>('member');
  const [editingMember, setEditingMember] = useState<PortalUser | null>(null);
  const [maintenanceModalOpen, setMaintenanceModalOpen] = useState(false);
  const [editingMaintenance, setEditingMaintenance] = useState<MaintenanceRecord | null>(null);
  const [corpusModalOpen, setCorpusModalOpen] = useState(false);
  const [passwordTargetUser, setPasswordTargetUser] = useState<PortalUser | null>(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceSchedule | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [eventContribModalOpen, setEventContribModalOpen] = useState(false);
  const [eventExpenseModalOpen, setEventExpenseModalOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2800);
  }, []);

  const fetchPortal = useCallback(async () => {
    try {
      const res = await fetch('/api/portal', { cache: 'no-store' });
      if (res.status === 401) {
        setData(null);
        return;
      }
      if (!res.ok) throw new Error('Failed to load portal');
      const json: PortalData = await res.json();
      setData(json);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPortal();
  }, [fetchPortal]);

  async function apiRequest(url: string, options?: RequestInit) {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error || 'Request failed');
    }
    return json;
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setData(null);
  }

  const user = data?.user ?? null;
  const isAdmin = user?.role === 'admin';

  const activeConcern = useMemo(
    () => data?.concerns.find((c) => c.id === activeDrawerId) ?? null,
    [data?.concerns, activeDrawerId]
  );

  const filteredConcerns = useMemo(() => {
    if (!data) return [];
    const q = concernSearch.trim().toLowerCase();
    return data.concerns.filter((c) => {
      if (concernCategoryFilter !== 'All' && c.category !== concernCategoryFilter) return false;
      if (concernStatusFilter !== 'All' && c.status !== concernStatusFilter) return false;
      if (
        q &&
        !`${c.id} ${c.flat} ${c.authorName} ${c.subject} ${c.category}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, concernSearch, concernCategoryFilter, concernStatusFilter]);

  const filteredMaintenance = useMemo(() => {
    if (!data) return [];
    if (!maintMonthFilter) return data.maintenanceRecords;
    return data.maintenanceRecords.filter((r) => r.billingMonth === maintMonthFilter);
  }, [data, maintMonthFilter]);

  const filteredEventContributions = useMemo(() => {
    if (!data) return [];
    return data.eventContributions.filter((c) => c.eventName === selectedEvent);
  }, [data, selectedEvent]);

  const filteredEventExpenses = useMemo(() => {
    if (!data) return [];
    return data.eventExpenses.filter((e) => e.eventName === selectedEvent);
  }, [data, selectedEvent]);

  function exportToExcel(year: string, month: string) {
    if (!data || !isAdmin) return;
    const selectedYm = `${year}-${month}`;
    const wb = XLSX.utils.book_new();

    const maintRows = data.maintenanceRecords
      .filter((r) => r.billingMonth === selectedYm)
      .map((r) => ({
        Flat: r.flat,
        'Month / Year': formatMonth(r.billingMonth),
        'Amount Paid (INR)': r.amount,
        Status: r.status,
      }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(maintRows), 'Monthly Maintenance');

    const expRows = data.expenses
      .filter((e) => e.month === selectedYm)
      .map((e) => ({
        Month: formatMonth(e.month),
        Category: e.category,
        Description: e.description,
        'Amount (INR)': e.amount,
      }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), 'Monthly Expenditures');

    const workerRows = data.workers.map((w) => ({
      Name: w.name,
      Role: w.role,
      Phone: w.phone,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(workerRows), 'Worker Contacts');

    const concernRows = data.concerns
      .filter((c) => c.createdAt.startsWith(selectedYm))
      .map((c) => ({
        Ticket: c.id,
        Flat: c.flat,
        Member: c.authorName,
        Category: c.category,
        Subject: c.subject,
        Status: c.status,
        Created: c.createdAt,
      }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(concernRows), 'Concerns');

    const corpusRows = [
      {
        'Corpus Fund (INR)': data.corpusFund.amount,
        Note: data.corpusFund.note || '—',
        'Last Updated': data.corpusFund.updatedAt,
      },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(corpusRows), 'Corpus Fund');

    XLSX.writeFile(wb, `VRUSHABADRI_TOWERS_${selectedYm}.xlsx`);
    setExportModalOpen(false);
    showToast(`Exported Excel for ${formatMonth(selectedYm)}.`);
  }

  function scrollToSection(sectionId: string) {
    setActiveNav(sectionId);
    setMobileNavOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading VRUSHABADRI TOWERS Portal...
      </div>
    );
  }

  if (!data || !user) {
    return <LoginScreen onSuccess={fetchPortal} />;
  }

  const totalCollected = data.maintenanceRecords
    .filter((m) => m.status === 'Paid')
    .reduce((sum, m) => sum + Number(m.amount || 0), 0);
  const latestUserPayment = data.maintenanceRecords[0] ?? null;
  const totalExpenses = data.expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const netBalance = totalCollected - totalExpenses;
  const openConcernsCount = data.concerns.filter((c) => c.status !== 'Resolved').length;

  const navItems = [
    { id: 'overviewSection', label: 'Overview', icon: LayoutDashboard },
    { id: 'maintenanceSection', label: 'Maintenance', icon: Building2 },
    ...(isAdmin ? [{ id: 'accountsSection', label: 'User & Admin Accounts', icon: Users }] : []),
    {
      id: 'concernsSection',
      label: 'Concerns',
      icon: MessageSquareWarning,
      badge: openConcernsCount > 0 ? openConcernsCount : undefined,
    },
    { id: 'expensesSection', label: 'Expenditures', icon: Receipt },
    { id: 'eventsSection', label: 'Festival Events', icon: Sparkles },
    { id: 'workersSection', label: 'Workers', icon: Wrench },
    { id: 'announcementsSection', label: 'Announcements', icon: Megaphone },
    { id: 'scheduleSection', label: 'Schedule', icon: CalendarClock },
  ];

  const kpiCards = isAdmin
    ? [
        {
          label: 'Collected Maintenance',
          value: formatINR(totalCollected),
          sub: 'Paid records',
          icon: Wallet,
          iconBg: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'Monthly Expenditures',
          value: formatINR(totalExpenses),
          sub: 'Building expenses',
          icon: Receipt,
          iconBg: 'bg-amber-50 text-amber-600',
        },
        {
          label: 'Net Balance',
          value: formatINR(netBalance),
          sub: 'Collected − Expenses',
          icon: Scale,
          iconBg: 'bg-sky-50 text-sky-600',
        },
        {
          label: 'Corpus Fund',
          value: formatINR(data.corpusFund.amount),
          sub: data.corpusFund.note || `Updated ${data.corpusFund.updatedAt}`,
          icon: Landmark,
          iconBg: 'bg-teal-50 text-teal-600',
          editable: true,
        },
        {
          label: 'Open Concerns',
          value: String(openConcernsCount),
          sub: 'Active tickets',
          icon: AlertCircle,
          iconBg: 'bg-rose-50 text-rose-600',
        },
      ]
    : [
        {
          label: 'Latest Maintenance',
          value: latestUserPayment ? formatINR(latestUserPayment.amount) : '₹0',
          sub: `Flat ${user.flat}`,
          icon: Wallet,
          iconBg: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'Billing Month',
          value: latestUserPayment ? formatMonth(latestUserPayment.billingMonth) : '—',
          sub: 'Latest cycle',
          icon: CalendarClock,
          iconBg: 'bg-sky-50 text-sky-600',
        },
        {
          label: 'Payment Status',
          value: latestUserPayment ? latestUserPayment.status : '—',
          sub: `Flat ${user.flat}`,
          icon: CheckCircle2,
          iconBg: 'bg-teal-50 text-teal-600',
        },
        {
          label: 'Corpus Fund',
          value: formatINR(data.corpusFund.amount),
          sub: data.corpusFund.note || `Updated ${data.corpusFund.updatedAt}`,
          icon: Landmark,
          iconBg: 'bg-indigo-50 text-indigo-600',
        },
        {
          label: 'Monthly Expenditures',
          value: formatINR(totalExpenses),
          sub: 'Total recorded',
          icon: Receipt,
          iconBg: 'bg-amber-50 text-amber-600',
        },
        {
          label: 'Your Open Concerns',
          value: String(openConcernsCount),
          sub: 'Active tickets',
          icon: AlertCircle,
          iconBg: 'bg-rose-50 text-rose-600',
        },
      ];

  const userInitials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const { pagedItems: pagedMaintenance } = paginateItems(filteredMaintenance, maintPage, 8);
  const allAccounts = [...data.admins, ...data.members];
  const { pagedItems: pagedAccounts } = paginateItems(allAccounts, accountsPage, 8);
  const { pagedItems: pagedEventContribs } = paginateItems(filteredEventContributions, eventContribPage, 6);
  const { pagedItems: pagedEventExpenses } = paginateItems(filteredEventExpenses, eventExpPage, 6);
  const { pagedItems: pagedConcerns } = paginateItems(filteredConcerns, concernsPage, 6);
  const { pagedItems: pagedExpenses } = paginateItems(data.expenses, expensesPage, 8);
  const { pagedItems: pagedWorkers } = paginateItems(data.workers, workersPage, 6);
  const { pagedItems: pagedAnnouncements } = paginateItems(data.announcements, announcementsPage, 6);
  const { pagedItems: pagedServices } = paginateItems(data.services, servicesPage, 6);

  const eventTotalIncoming = filteredEventContributions.reduce((s, c) => s + Number(c.amount || 0), 0);
  const eventTotalExpenses = filteredEventExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const eventNetBalance = eventTotalIncoming - eventTotalExpenses;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex overflow-x-clip">
      {/* MOBILE SIDEBAR BACKDROP */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 drawer-backdrop lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 text-slate-200 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand */}
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <img
                src="/apartment-logo.svg"
                alt="Vrushabadri Towers Logo"
                className="w-9 h-9 rounded-lg shadow"
              />
              <div>
                <div className="text-xs font-bold text-white tracking-wide leading-tight">
                  VRUSHABADRI
                </div>
                <div className="text-[10px] text-teal-400 font-semibold tracking-widest">
                  TOWERS
                </div>
              </div>
            </div>
            <button
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Role Pill */}
          <div className="px-5 pt-4 pb-2 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Workspace
            </span>
            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
              {isAdmin ? 'ADMIN' : 'USER'}
            </span>
          </div>

          {/* Nav Links */}
          <nav className="px-3 py-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                    isActive
                      ? 'bg-teal-600/20 text-teal-300 border border-teal-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Card */}
        <div className="p-4 border-t border-slate-800/80 space-y-2.5 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
              {userInitials || 'VT'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {isAdmin ? 'Managing Office' : `Flat ${user.flat}`}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => setChangePasswordOpen(true)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium cursor-pointer transition"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Password
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-medium cursor-pointer transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Utility Header (Sticky on both Mobile & Desktop) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 px-3 sm:px-8">
          <div className="min-h-16 py-2 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-xs sm:text-base font-bold text-slate-900 tracking-tight truncate">
                  VRUSHABADRI TOWERS
                </h1>
                <p className="text-[11px] text-slate-500 hidden sm:block">
                  {isAdmin
                    ? 'Admin Operations & Building Ledger'
                    : `Resident Portal • Flat ${user.flat}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={() => setRequestModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-[11px] sm:text-xs shadow-xs shadow-teal-600/20 cursor-pointer transition whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Submit Concern</span>
                <span className="sm:hidden">Concern</span>
              </button>
              {isAdmin && (
                <>
                  <button
                    onClick={() => setCorpusModalOpen(true)}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs cursor-pointer transition whitespace-nowrap"
                  >
                    <Landmark className="w-3.5 h-3.5 text-teal-600" />
                    Corpus Fund
                  </button>
                  <button
                    onClick={() => setExportModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[11px] sm:text-xs cursor-pointer transition whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">Export .xlsx</span>
                    <span className="sm:hidden">.xlsx</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-7 space-y-7">
          {/* Overview KPI Section */}
          <section id="overviewSection" className="scroll-mt-20 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Building Overview</h2>
                <p className="text-xs text-slate-500">
                  {isAdmin
                    ? 'Real-time maintenance collections, building expenditures, Corpus Fund, and active resident concerns.'
                    : `Welcome, ${user.name}. Track your flat payments, building Corpus Fund, expenditures, and private concerns.`}
                </p>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${
                isAdmin ? 'xl:grid-cols-5' : 'xl:grid-cols-3'
              }`}
            >
              {kpiCards.map((c) => {
                const Icon = c.icon;
                return (
                  <div
                    key={c.label}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-sm transition flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.iconBg}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      {'editable' in c && c.editable && isAdmin && (
                        <button
                          type="button"
                          onClick={() => setCorpusModalOpen(true)}
                          className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-[11px] font-semibold cursor-pointer transition"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-medium text-slate-500">{c.label}</div>
                      <div className="text-2xl font-bold text-slate-900 mt-1 tracking-tight">
                        {c.value}
                      </div>
                      {c.sub && (
                        <div className="text-[11px] text-slate-400 mt-1 truncate">{c.sub}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Monthly Maintenance */}
          <section
            id="maintenanceSection"
            className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Monthly Maintenance</h2>
                <p className="text-xs text-slate-500">
                  {isAdmin
                    ? 'Record and manage monthly maintenance payments by flat and month.'
                    : `Your monthly maintenance payment history for Flat ${user.flat}.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={maintMonthFilter}
                  onChange={(e) => {
                    setMaintMonthFilter(e.target.value);
                    setMaintPage(1);
                  }}
                  aria-label="Filter maintenance by month"
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                {maintMonthFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setMaintMonthFilter('');
                      setMaintPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    All Months
                  </button>
                )}
                {isAdmin && (
                  <button
                    onClick={() => {
                      setEditingMaintenance(null);
                      setMaintenanceModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Maintenance
                  </button>
                )}
              </div>
            </div>

            {/* Maintenance Ledger Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50/80">
                    <th className="py-3 px-4">Flat</th>
                    <th className="py-3 px-4">Month / Year</th>
                    <th className="py-3 px-4">Amount Paid</th>
                    <th className="py-3 px-4">Status</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedMaintenance.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 5 : 4} className="py-8 text-center text-slate-400 text-xs">
                        {maintMonthFilter
                          ? `No maintenance records for ${formatMonth(maintMonthFilter)}.`
                          : isAdmin
                          ? 'No maintenance payments recorded yet. Click "+ Add Maintenance" to add one.'
                          : `No maintenance payments recorded for Flat ${user.flat} yet.`}
                      </td>
                    </tr>
                  ) : (
                    pagedMaintenance.map((r) => {
                      const badge =
                        r.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.status === 'Pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800';
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-3 px-4 font-semibold text-slate-900">{r.flat}</td>
                          <td className="py-3 px-4 text-slate-600">{formatMonth(r.billingMonth)}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{formatINR(r.amount)}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge}`}>
                              {r.status}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                onClick={() => {
                                  setEditingMaintenance(r);
                                  setMaintenanceModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                onClick={async () => {
                                  if (!confirm('Delete this maintenance record?')) return;
                                  try {
                                    await apiRequest(`/api/maintenance/${r.id}`, { method: 'DELETE' });
                                    await fetchPortal();
                                    showToast('Maintenance record deleted.');
                                  } catch (e) {
                                    showToast((e as Error).message);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
                              >
                                Delete
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={filteredMaintenance.length}
              pageSize={8}
              currentPage={maintPage}
              onPageChange={setMaintPage}
            />
          </section>

          {/* User & Admin Accounts (Admin only) */}
          {isAdmin && (
            <section
              id="accountsSection"
              className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">User &amp; Admin Accounts</h2>
                  <p className="text-xs text-slate-500">
                    Create and manage resident users and committee admins.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setEditingMember(null);
                      setMemberDefaultRole('member');
                      setMemberModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add User
                  </button>
                  <button
                    onClick={() => {
                      setEditingMember(null);
                      setMemberDefaultRole('admin');
                      setMemberModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Add Admin
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50/80">
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Username</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Flat / Office</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedAccounts.map((acc) => {
                      const isSelf = acc.id === user.id;
                      const isAccAdmin = acc.role === 'admin';
                      return (
                        <tr key={acc.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-3 px-4 font-semibold">
                            {acc.name}
                            {isSelf && (
                              <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                                You
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-500">{acc.username}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                isAccAdmin
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-teal-50 text-teal-800 border border-teal-200'
                              }`}
                            >
                              {isAccAdmin ? 'ADMIN' : 'USER'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-700">{acc.flat || 'Office'}</td>
                          <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              onClick={() => {
                                setEditingMember(acc);
                                setMemberDefaultRole(acc.role);
                                setMemberModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => setPasswordTargetUser(acc)}
                              className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-medium cursor-pointer"
                            >
                              Reset
                            </button>
                            {!isSelf && (
                              <button
                                onClick={async () => {
                                  if (!confirm(`Delete this ${isAccAdmin ? 'admin' : 'user'} account?`)) return;
                                  try {
                                    await apiRequest(`/api/users/${acc.id}`, { method: 'DELETE' });
                                    await fetchPortal();
                                    showToast('Account deleted.');
                                  } catch (e) {
                                    showToast((e as Error).message);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                totalItems={allAccounts.length}
                pageSize={8}
                currentPage={accountsPage}
                onPageChange={setAccountsPage}
              />
            </section>
          )}

          {/* Concerns */}
          <section
            id="concernsSection"
            className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {isAdmin ? 'All Members Concerns' : 'My Private Concerns'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isAdmin
                    ? 'Only Admin can view all resident concerns, assign workers, update status, or delete.'
                    : 'Private to you and the Admin — other residents cannot see your concerns.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={concernSearch}
                  onChange={(e) => {
                    setConcernSearch(e.target.value);
                    setConcernsPage(1);
                  }}
                  placeholder="Search ticket, flat, issue..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs w-48 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <select
                  value={concernCategoryFilter}
                  onChange={(e) => {
                    setConcernCategoryFilter(e.target.value);
                    setConcernsPage(1);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="All">All Apartment Categories</option>
                  {CONCERN_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  value={concernStatusFilter}
                  onChange={(e) => {
                    setConcernStatusFilter(e.target.value);
                    setConcernsPage(1);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="All">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {pagedConcerns.length === 0 ? (
                <div className="text-sm text-slate-500 py-8 text-center border border-dashed border-slate-200 rounded-xl">
                  No concerns match your filter.
                </div>
              ) : (
                pagedConcerns.map((c) => {
                  const badge =
                    c.status === 'Resolved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : c.status === 'In Progress'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-sky-100 text-sky-800';
                  const worker = data.workers.find((w) => w.id === c.assignedWorkerId);
                  return (
                    <div
                      key={c.id}
                      className="border border-slate-200/90 rounded-xl p-4 hover:border-teal-300 hover:bg-slate-50/50 transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div
                        className="space-y-1 cursor-pointer"
                        onClick={() => setActiveDrawerId(c.id)}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-teal-700">{c.id}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge}`}>
                            {c.status}
                          </span>
                          <span className="text-xs text-slate-500">
                            {c.category} • Flat {c.flat} ({c.authorName})
                          </span>
                        </div>
                        <div className="font-semibold text-sm text-slate-900">{c.subject}</div>
                        <div className="text-xs text-slate-500">
                          {c.createdAt}
                          {worker ? ` • Assigned: ${worker.name}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => setActiveDrawerId(c.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          View
                        </button>
                        {isAdmin && (
                          <button
                            onClick={async () => {
                              if (!confirm('Delete this concern permanently?')) return;
                              try {
                                await apiRequest(`/api/concerns/${c.id}`, { method: 'DELETE' });
                                if (activeDrawerId === c.id) setActiveDrawerId(null);
                                await fetchPortal();
                                showToast('Concern deleted.');
                              } catch (e) {
                                showToast((e as Error).message);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <Pagination
              totalItems={filteredConcerns.length}
              pageSize={6}
              currentPage={concernsPage}
              onPageChange={setConcernsPage}
            />
          </section>

          {/* Monthly Expenditures (Visible to all users, managed by Admin) */}
          <section
            id="expensesSection"
            className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Monthly Expenditures</h2>
                <p className="text-xs text-slate-500">
                  {isAdmin
                    ? 'Track building expenses, vendor bills, and net balance.'
                    : 'Transparent monthly building expenses and vendor bills.'}
                </p>
              </div>
              {isAdmin && (
                <button
                  onClick={() => setExpenseModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Expenditure
                </button>
              )}
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50/80">
                    <th className="py-3 px-4">Month</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Amount (₹)</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 5 : 4} className="py-8 text-center text-slate-400 text-xs">
                        No expenditures recorded.
                      </td>
                    </tr>
                  ) : (
                    pagedExpenses.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3 px-4">{formatMonth(e.month)}</td>
                        <td className="py-3 px-4 font-medium">{e.category}</td>
                        <td className="py-3 px-4 text-slate-600">{e.description}</td>
                        <td className="py-3 px-4 font-semibold">{formatINR(e.amount)}</td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={async () => {
                                try {
                                  await apiRequest(`/api/expenses/${e.id}`, { method: 'DELETE' });
                                  await fetchPortal();
                                  showToast('Expenditure removed.');
                                } catch (err) {
                                  showToast((err as Error).message);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={data.expenses.length}
              pageSize={8}
              currentPage={expensesPage}
              onPageChange={setExpensesPage}
            />
          </section>

          {/* Festival & External Events (Incoming Amounts & Expenses) */}
          <section
            id="eventsSection"
            className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Festival &amp; External Events</h2>
                <p className="text-xs text-slate-500">
                  Select an event to view incoming contributions, expenses, and net event balance.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedEvent}
                  onChange={(e) => {
                    setSelectedEvent(e.target.value as EventName);
                    setEventContribPage(1);
                    setEventExpPage(1);
                  }}
                  aria-label="Select festival event"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {EVENT_OPTIONS.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => setEventContribModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Incoming Amount
                    </button>
                    <button
                      onClick={() => setEventExpenseModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Event Expense
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Selected Event Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/50">
                <div className="text-xs font-medium text-emerald-700">{selectedEvent} • Total Incoming</div>
                <div className="text-xl font-bold text-emerald-950 mt-1">{formatINR(eventTotalIncoming)}</div>
              </div>
              <div className="p-4 rounded-xl border border-amber-200/80 bg-amber-50/50">
                <div className="text-xs font-medium text-amber-700">{selectedEvent} • Total Expenses</div>
                <div className="text-xl font-bold text-amber-950 mt-1">{formatINR(eventTotalExpenses)}</div>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80">
                <div className="text-xs font-medium text-slate-600">{selectedEvent} • Net Balance</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{formatINR(eventNetBalance)}</div>
              </div>
            </div>

            {/* Event Incoming & Expenses Tables */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Incoming Contributions ({selectedEvent})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50/80">
                        <th className="py-2.5 px-3">Flat</th>
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3">Amount Given</th>
                        <th className="py-2.5 px-3">Date</th>
                        {isAdmin && <th className="py-2.5 px-3 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedEventContribs.length === 0 ? (
                        <tr>
                          <td colSpan={isAdmin ? 5 : 4} className="py-6 text-center text-slate-400 text-xs">
                            No incoming contributions recorded for {selectedEvent}.
                          </td>
                        </tr>
                      ) : (
                        pagedEventContribs.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50/60 transition">
                            <td className="py-2.5 px-3 font-semibold">{c.flat}</td>
                            <td className="py-2.5 px-3">{c.contributorName}</td>
                            <td className="py-2.5 px-3 font-semibold text-emerald-700">{formatINR(c.amount)}</td>
                            <td className="py-2.5 px-3 text-xs text-slate-500">{c.date}</td>
                            {isAdmin && (
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  onClick={async () => {
                                    try {
                                      await apiRequest(`/api/events/contributions/${c.id}`, { method: 'DELETE' });
                                      await fetchPortal();
                                      showToast('Contribution removed.');
                                    } catch (err) {
                                      showToast((err as Error).message);
                                    }
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
                                >
                                  Delete
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  totalItems={filteredEventContributions.length}
                  pageSize={6}
                  currentPage={eventContribPage}
                  onPageChange={setEventContribPage}
                />
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Event Expenses ({selectedEvent})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50/80">
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Date</th>
                        {isAdmin && <th className="py-2.5 px-3 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedEventExpenses.length === 0 ? (
                        <tr>
                          <td colSpan={isAdmin ? 4 : 3} className="py-6 text-center text-slate-400 text-xs">
                            No expenses recorded for {selectedEvent}.
                          </td>
                        </tr>
                      ) : (
                        pagedEventExpenses.map((e) => (
                          <tr key={e.id} className="hover:bg-slate-50/60 transition">
                            <td className="py-2.5 px-3 text-slate-700">{e.description}</td>
                            <td className="py-2.5 px-3 font-semibold text-amber-700">{formatINR(e.amount)}</td>
                            <td className="py-2.5 px-3 text-xs text-slate-500">{e.date}</td>
                            {isAdmin && (
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  onClick={async () => {
                                    try {
                                      await apiRequest(`/api/events/expenses/${e.id}`, { method: 'DELETE' });
                                      await fetchPortal();
                                      showToast('Event expense removed.');
                                    } catch (err) {
                                      showToast((err as Error).message);
                                    }
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
                                >
                                  Delete
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  totalItems={filteredEventExpenses.length}
                  pageSize={6}
                  currentPage={eventExpPage}
                  onPageChange={setEventExpPage}
                />
              </div>
            </div>
          </section>

          {/* Workers */}
          <section
            id="workersSection"
            className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Worker Contact Directory</h2>
                <p className="text-xs text-slate-500">On-site maintenance staff numbers.</p>
              </div>
              {isAdmin && (
                <button
                  onClick={() => setWorkerModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Worker
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {pagedWorkers.length === 0 ? (
                <div className="text-xs text-slate-400">No workers added yet.</div>
              ) : (
                pagedWorkers.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50/50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                        <Wrench className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{w.name}</div>
                        <div className="text-xs text-slate-500 truncate">{w.role}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`tel:${w.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 text-xs font-semibold hover:bg-teal-100"
                      >
                        <Phone className="w-3 h-3" />
                        {w.phone}
                      </a>
                      {isAdmin && (
                        <button
                          onClick={async () => {
                            try {
                              await apiRequest(`/api/workers/${w.id}`, { method: 'DELETE' });
                              await fetchPortal();
                              showToast('Worker removed.');
                            } catch (err) {
                              showToast((err as Error).message);
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="mt-4">
              <Pagination
                totalItems={data.workers.length}
                pageSize={6}
                currentPage={workersPage}
                onPageChange={setWorkersPage}
              />
            </div>
          </section>

          {/* Announcements */}
          <section
            id="announcementsSection"
            className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Building Announcements</h2>
                <p className="text-xs text-slate-500">Notices and updates for VRUSHABADRI TOWERS.</p>
              </div>
              {isAdmin && (
                <button
                  onClick={() => {
                    setEditingAnnouncement(null);
                    setAnnouncementModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Notice
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {pagedAnnouncements.length === 0 ? (
                <div className="text-xs text-slate-400">No announcements.</div>
              ) : (
                pagedAnnouncements.map((a) => (
                  <div
                    key={a.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                            <Megaphone className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{a.title}</div>
                            <div className="text-[11px] text-slate-400">{a.date}</div>
                          </div>
                        </div>
                        {isAdmin && (
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => {
                                setEditingAnnouncement(a);
                                setAnnouncementModalOpen(true);
                              }}
                              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  await apiRequest(`/api/announcements/${a.id}`, { method: 'DELETE' });
                                  await fetchPortal();
                                  showToast('Announcement deleted.');
                                } catch (err) {
                                  showToast((err as Error).message);
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-2">{a.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="mt-4">
              <Pagination
                totalItems={data.workers.length}
                pageSize={6}
                currentPage={workersPage}
                onPageChange={setWorkersPage}
              />
            </div>
          </section>

          {/* Service & Preventative Maintenance Schedule */}
          <section
            id="scheduleSection"
            className="scroll-mt-20 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Service &amp; Preventative Maintenance Schedule
                </h2>
                <p className="text-xs text-slate-500">Routine inspections and servicing calendar.</p>
              </div>
              {isAdmin && (
                <button
                  onClick={() => {
                    setEditingService(null);
                    setServiceModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Schedule
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {pagedServices.length === 0 ? (
                <div className="text-xs text-slate-400">No schedules configured.</div>
              ) : (
                pagedServices.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 mt-0.5">
                        <CalendarClock className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{s.title}</div>
                        <div className="text-xs text-slate-500 mt-1">
                          {s.frequency} • Next: {s.nextDate}
                        </div>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setEditingService(s);
                            setServiceModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              await apiRequest(`/api/services/${s.id}`, { method: 'DELETE' });
                              await fetchPortal();
                              showToast('Schedule deleted.');
                            } catch (err) {
                              showToast((err as Error).message);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="mt-4">
              <Pagination
                totalItems={data.workers.length}
                pageSize={6}
                currentPage={workersPage}
                onPageChange={setWorkersPage}
              />
            </div>
          </section>
        </main>

        <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
          VRUSHABADRI TOWERS • Resident &amp; Admin Maintenance Portal
        </footer>
      </div>

      {/* MODALS & DRAWER */}
      <RequestModal
        open={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            const res = await apiRequest('/api/concerns', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            setRequestModalOpen(false);
            await fetchPortal();
            showToast(`Concern ${res.concern.id} submitted privately.`);
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <ConcernDrawer
        concern={activeConcern}
        isAdmin={isAdmin}
        workers={data.workers}
        onClose={() => setActiveDrawerId(null)}
        onUpdateStatus={async (id: string, status: ConcernStatus) => {
          try {
            await apiRequest(`/api/concerns/${id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status }),
            });
            await fetchPortal();
            showToast('Status updated.');
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
        onAssignWorker={async (id: string, workerId: string) => {
          try {
            await apiRequest(`/api/concerns/${id}`, {
              method: 'PATCH',
              body: JSON.stringify({ assignedWorkerId: workerId }),
            });
            await fetchPortal();
            showToast('Worker assigned.');
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
        onAddComment={async (id: string, text: string) => {
          try {
            await apiRequest(`/api/concerns/${id}/comments`, {
              method: 'POST',
              body: JSON.stringify({ text }),
            });
            await fetchPortal();
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <MemberModal
        open={memberModalOpen}
        editingMember={editingMember}
        defaultRole={memberDefaultRole}
        onClose={() => setMemberModalOpen(false)}
        onSave={async (payload: {
          id?: string;
          role: UserRole;
          name: string;
          flat: string;
          username: string;
          password?: string;
        }) => {
          try {
            if (payload.id) {
              await apiRequest(`/api/users/${payload.id}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
              });
              showToast(payload.role === 'admin' ? 'Admin updated.' : 'User updated.');
            } else {
              await apiRequest('/api/users', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast(payload.role === 'admin' ? 'Admin created.' : 'User created.');
            }
            setMemberModalOpen(false);
            await fetchPortal();
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <MaintenanceModal
        open={maintenanceModalOpen}
        editingRecord={editingMaintenance}
        onClose={() => setMaintenanceModalOpen(false)}
        onSave={async (payload: {
          id?: string;
          flat: string;
          billingMonth: string;
          amount: number;
          status: PaymentStatus;
        }) => {
          try {
            if (payload.id) {
              await apiRequest(`/api/maintenance/${payload.id}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
              });
              showToast('Maintenance record updated.');
            } else {
              await apiRequest('/api/maintenance', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast('Maintenance record added.');
            }
            setMaintenanceModalOpen(false);
            await fetchPortal();
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <CorpusFundModal
        open={corpusModalOpen}
        corpusFund={data.corpusFund}
        onClose={() => setCorpusModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            await apiRequest('/api/corpus-fund', {
              method: 'PUT',
              body: JSON.stringify(payload),
            });
            setCorpusModalOpen(false);
            await fetchPortal();
            showToast('Corpus Fund updated.');
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <PasswordModal
        targetUser={passwordTargetUser}
        onClose={() => setPasswordTargetUser(null)}
        onSubmit={async (id, name, password) => {
          try {
            await apiRequest(`/api/users/${id}`, {
              method: 'PATCH',
              body: JSON.stringify({ name, password }),
            });
            setPasswordTargetUser(null);
            await fetchPortal();
            showToast('Name and password updated.');
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onSubmit={async (payload) => {
          await apiRequest('/api/auth/change-password', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          setChangePasswordOpen(false);
          showToast('Your password has been updated.');
        }}
      />

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            await apiRequest('/api/expenses', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            setExpenseModalOpen(false);
            await fetchPortal();
            showToast('Expenditure added.');
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <WorkerModal
        open={workerModalOpen}
        onClose={() => setWorkerModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            await apiRequest('/api/workers', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            setWorkerModalOpen(false);
            await fetchPortal();
            showToast('Worker added.');
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <AnnouncementModal
        open={announcementModalOpen}
        editing={editingAnnouncement}
        onClose={() => setAnnouncementModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            if (payload.id) {
              await apiRequest(`/api/announcements/${payload.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ title: payload.title, message: payload.message }),
              });
              showToast('Announcement updated.');
            } else {
              await apiRequest('/api/announcements', {
                method: 'POST',
                body: JSON.stringify({ title: payload.title, message: payload.message }),
              });
              showToast('Announcement published.');
            }
            setAnnouncementModalOpen(false);
            await fetchPortal();
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <ServiceModal
        open={serviceModalOpen}
        editing={editingService}
        onClose={() => setServiceModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            if (payload.id) {
              await apiRequest(`/api/services/${payload.id}`, {
                method: 'PATCH',
                body: JSON.stringify({
                  title: payload.title,
                  frequency: payload.frequency,
                  nextDate: payload.nextDate,
                }),
              });
              showToast('Schedule updated.');
            } else {
              await apiRequest('/api/services', {
                method: 'POST',
                body: JSON.stringify({
                  title: payload.title,
                  frequency: payload.frequency,
                  nextDate: payload.nextDate,
                }),
              });
              showToast('Schedule added.');
            }
            setServiceModalOpen(false);
            await fetchPortal();
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <ExportExcelModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExport={exportToExcel}
      />

      <EventContributionModal
        open={eventContribModalOpen}
        defaultEvent={selectedEvent}
        onClose={() => setEventContribModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            await apiRequest('/api/events/contributions', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            setSelectedEvent(payload.eventName);
            setEventContribModalOpen(false);
            await fetchPortal();
            showToast(`Added incoming amount for ${payload.eventName}.`);
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      <EventExpenseModal
        open={eventExpenseModalOpen}
        defaultEvent={selectedEvent}
        onClose={() => setEventExpenseModalOpen(false)}
        onSubmit={async (payload) => {
          try {
            await apiRequest('/api/events/expenses', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            setSelectedEvent(payload.eventName);
            setEventExpenseModalOpen(false);
            await fetchPortal();
            showToast(`Added expense for ${payload.eventName}.`);
          } catch (err) {
            showToast((err as Error).message);
          }
        }}
      />

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
