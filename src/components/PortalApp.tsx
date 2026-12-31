'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { CONCERN_CATEGORIES, formatINR, formatMonth } from '@/lib/format';
import { LoginScreen } from './LoginScreen';
import {
  AnnouncementModal,
  ChangePasswordModal,
  ConcernDrawer,
  CorpusFundModal,
  ExpenseModal,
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
}

export function PortalApp() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PortalData | null>(null);
  const [toast, setToast] = useState('');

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

  function exportToExcel() {
    if (!data || !isAdmin) return;
    const wb = XLSX.utils.book_new();

    const maintRows = data.maintenanceRecords.map((r) => ({
      Flat: r.flat,
      'Month / Year': formatMonth(r.billingMonth),
      'Amount Paid (INR)': r.amount,
      Status: r.status,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(maintRows), 'Monthly Maintenance');

    const expRows = data.expenses.map((e) => ({
      Month: e.month,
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

    const concernRows = data.concerns.map((c) => ({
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

    XLSX.writeFile(wb, 'VRUSHABADRI_TOWERS_Maintenance.xlsx');
    showToast('Excel workbook exported.');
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

  const kpiCards = isAdmin
    ? [
        { label: 'Collected Maintenance', value: formatINR(totalCollected), sub: '' },
        { label: 'Monthly Expenditures', value: formatINR(totalExpenses), sub: '' },
        { label: 'Net Balance', value: formatINR(netBalance), sub: '' },
        {
          label: 'Corpus Fund',
          value: formatINR(data.corpusFund.amount),
          sub: data.corpusFund.note || `Updated ${data.corpusFund.updatedAt}`,
        },
        { label: 'Open Concerns', value: String(openConcernsCount), sub: '' },
      ]
    : [
        {
          label: 'Latest Maintenance',
          value: latestUserPayment ? formatINR(latestUserPayment.amount) : '₹0',
          sub: `Flat ${user.flat}`,
        },
        {
          label: 'Billing Month',
          value: latestUserPayment ? formatMonth(latestUserPayment.billingMonth) : '—',
          sub: '',
        },
        {
          label: 'Payment Status',
          value: latestUserPayment ? latestUserPayment.status : '—',
          sub: '',
        },
        {
          label: 'Corpus Fund',
          value: formatINR(data.corpusFund.amount),
          sub: data.corpusFund.note || `Updated ${data.corpusFund.updatedAt}`,
        },
        { label: 'Monthly Expenditures', value: formatINR(totalExpenses), sub: '' },
        { label: 'Your Open Concerns', value: String(openConcernsCount), sub: '' },
      ];

  function scrollToSection(sectionId: string) {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Nav */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/apartment-logo.svg"
              alt="Vrushabadri Towers Logo"
              className="w-9 h-9 rounded-lg"
            />
            <div>
              <span className="font-bold text-slate-900 text-sm sm:text-base tracking-tight">
                VRUSHABADRI TOWERS
              </span>
              <span className="ml-2 px-2 py-0.5 text-[11px] font-semibold rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                {isAdmin ? 'ADMIN' : 'USER'}
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
            {[
              { id: 'overviewSection', label: 'Overview' },
              { id: 'maintenanceSection', label: 'Maintenance' },
              { id: 'concernsSection', label: 'Concerns' },
              { id: 'expensesSection', label: 'Expenditures' },
              { id: 'workersSection', label: 'Workers' },
              { id: 'announcementsSection', label: 'Announcements' },
              { id: 'scheduleSection', label: 'Schedule' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="hover:text-teal-700 cursor-pointer"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="text-right hidden sm:block mr-1">
              <div className="text-xs font-semibold text-slate-800">{user.name}</div>
              <div className="text-[11px] text-slate-500">
                {isAdmin ? 'Managing Office' : `Flat ${user.flat}`}
              </div>
            </div>
            <button
              onClick={() => setChangePasswordOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Reset Password
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 space-y-8">
        {/* Hero / Overview */}
        <section
          id="overviewSection"
          className="scroll-mt-20 bg-gradient-to-r from-slate-900 to-teal-900 text-white rounded-2xl p-6 sm:p-8 shadow-sm"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-teal-300 font-semibold">
                Resident &amp; Admin Portal
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1">VRUSHABADRI TOWERS</h1>
              <p className="text-sm text-slate-200 mt-1">
                {isAdmin
                  ? 'Manage residents, monthly maintenance, expenditures, workers, announcements, and private concerns.'
                  : `Welcome, ${user.name} (${user.flat}). View your maintenance bill, worker contacts, and private concerns.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => setRequestModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                + Submit Private Concern
              </button>
              {isAdmin && (
                <>
                  <button
                    onClick={() => setCorpusModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-teal-800/80 hover:bg-teal-700 text-white border border-teal-400/30 font-semibold text-sm cursor-pointer"
                  >
                    Update Corpus Fund
                  </button>
                  <button
                    onClick={exportToExcel}
                    className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-semibold text-sm cursor-pointer"
                  >
                    Export Excel (.xlsx)
                  </button>
                </>
              )}
            </div>
          </div>

          <div
            className={`grid grid-cols-2 gap-3.5 mt-6 ${
              isAdmin ? 'lg:grid-cols-5' : 'md:grid-cols-3 lg:grid-cols-6'
            }`}
          >
            {kpiCards.map((c) => (
              <div key={c.label} className="bg-white/10 border border-white/15 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-teal-200">{c.label}</div>
                  {isAdmin && c.label === 'Corpus Fund' && (
                    <button
                      type="button"
                      onClick={() => setCorpusModalOpen(true)}
                      className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                </div>
                <div className="text-xl font-bold mt-1">{c.value}</div>
                {c.sub && <div className="text-[11px] text-slate-300 mt-1 truncate">{c.sub}</div>}
              </div>
            ))}
          </div>
        </section>

        {/* Monthly Maintenance */}
        <section id="maintenanceSection" className="scroll-mt-20 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Monthly Maintenance</h2>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'Record and manage monthly maintenance payments by flat.'
                  : `Your monthly maintenance payment history for Flat ${user.flat}.`}
              </p>
            </div>
            {isAdmin && (
              <button
                onClick={() => {
                  setEditingMaintenance(null);
                  setMaintenanceModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                + Add Maintenance
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-3">Flat</th>
                  <th className="py-2.5 px-3">Month / Year</th>
                  <th className="py-2.5 px-3">Amount Paid</th>
                  <th className="py-2.5 px-3">Status</th>
                  {isAdmin && <th className="py-2.5 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.maintenanceRecords.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 5 : 4} className="py-6 text-center text-slate-400 text-xs">
                      {isAdmin
                        ? 'No maintenance payments recorded yet. Click "+ Add Maintenance" to add one.'
                        : `No maintenance payments recorded for Flat ${user.flat} yet.`}
                    </td>
                  </tr>
                ) : (
                  data.maintenanceRecords.map((r) => {
                    const badge =
                      r.status === 'Paid'
                        ? 'bg-emerald-100 text-emerald-800'
                        : r.status === 'Pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800';
                    return (
                      <tr key={r.id}>
                        <td className="py-2.5 px-3 font-semibold">{r.flat}</td>
                        <td className="py-2.5 px-3">{formatMonth(r.billingMonth)}</td>
                        <td className="py-2.5 px-3 font-semibold">{formatINR(r.amount)}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${badge}`}>
                            {r.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              onClick={() => {
                                setEditingMaintenance(r);
                                setMaintenanceModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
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
                              className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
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
        </section>

        {/* User & Admin Accounts (Admin only) */}
        {isAdmin && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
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
                  className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  + Add User
                </button>
                <button
                  onClick={() => {
                    setEditingMember(null);
                    setMemberDefaultRole('admin');
                    setMemberModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  + Add Admin
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Username</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Flat / Office</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...data.admins, ...data.members].map((acc) => {
                    const isSelf = acc.id === user.id;
                    const isAccAdmin = acc.role === 'admin';
                    return (
                      <tr key={acc.id}>
                        <td className="py-2.5 px-3 font-semibold">
                          {acc.name}
                          {isSelf && (
                            <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                              You
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">{acc.username}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              isAccAdmin
                                ? 'bg-slate-900 text-white'
                                : 'bg-teal-50 text-teal-800 border border-teal-200'
                            }`}
                          >
                            {isAccAdmin ? 'ADMIN' : 'USER'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">{acc.flat || 'Office'}</td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => {
                              setEditingMember(acc);
                              setMemberDefaultRole(acc.role);
                              setMemberModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setPasswordTargetUser(acc)}
                            className="px-2.5 py-1 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-medium cursor-pointer"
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
                              className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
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
          </section>
        )}

        {/* Concerns */}
        <section id="concernsSection" className="scroll-mt-20 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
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
                onChange={(e) => setConcernSearch(e.target.value)}
                placeholder="Search ticket, flat, issue..."
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs w-48 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <select
                value={concernCategoryFilter}
                onChange={(e) => setConcernCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                onChange={(e) => setConcernStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {filteredConcerns.length === 0 ? (
              <div className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                No concerns match your filter.
              </div>
            ) : (
              filteredConcerns.map((c) => {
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
                    className="border border-slate-200 rounded-xl p-4 hover:border-teal-300 transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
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
        </section>

        {/* Monthly Expenditures (Visible to all users, managed by Admin) */}
        <section id="expensesSection" className="scroll-mt-20 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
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
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                + Add Expenditure
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-3">Month</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Amount (₹)</th>
                  {isAdmin && <th className="py-2.5 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.expenses.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 5 : 4} className="py-4 text-center text-slate-400">
                      No expenditures recorded.
                    </td>
                  </tr>
                ) : (
                  data.expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2.5 px-3">{formatMonth(e.month)}</td>
                      <td className="py-2.5 px-3 font-medium">{e.category}</td>
                      <td className="py-2.5 px-3 text-slate-600">{e.description}</td>
                      <td className="py-2.5 px-3 font-semibold">{formatINR(e.amount)}</td>
                      {isAdmin && (
                        <td className="py-2.5 px-3 text-right">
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
                            className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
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
        </section>

        {/* Workers */}
        <section id="workersSection" className="scroll-mt-20 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Worker Contact Directory</h2>
              <p className="text-xs text-slate-500">On-site maintenance staff numbers.</p>
            </div>
            {isAdmin && (
              <button
                onClick={() => setWorkerModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                + Add Worker
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {data.workers.length === 0 ? (
              <div className="text-xs text-slate-400">No workers added yet.</div>
            ) : (
              data.workers.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{w.name}</div>
                    <div className="text-xs text-slate-500">{w.role}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${w.phone.replace(/\s+/g, '')}`}
                      className="px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 text-xs font-semibold hover:bg-teal-100"
                    >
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
                        className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-xs cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Announcements */}
        <section id="announcementsSection" className="scroll-mt-20 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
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
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                + Add Notice
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {data.announcements.length === 0 ? (
              <div className="text-xs text-slate-400">No announcements.</div>
            ) : (
              data.announcements.map((a) => (
                <div key={a.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{a.title}</div>
                        <div className="text-[11px] text-slate-400">{a.date}</div>
                      </div>
                      {isAdmin && (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              setEditingAnnouncement(a);
                              setAnnouncementModalOpen(true);
                            }}
                            className="px-2 py-1 rounded bg-white border border-slate-200 text-xs cursor-pointer"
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
                            className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-xs cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5">{a.message}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Service & Preventative Maintenance Schedule */}
        <section id="scheduleSection" className="scroll-mt-20 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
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
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
              >
                + Add Schedule
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {data.services.length === 0 ? (
              <div className="text-xs text-slate-400">No schedules configured.</div>
            ) : (
              data.services.map((s) => (
                <div
                  key={s.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{s.title}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {s.frequency} • Next: {s.nextDate}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingService(s);
                          setServiceModalOpen(true);
                        }}
                        className="px-2.5 py-1 rounded bg-white border border-slate-200 text-xs cursor-pointer"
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
                        className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 text-xs cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        VRUSHABADRI TOWERS • Resident &amp; Admin Maintenance Portal
      </footer>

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

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
