'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { CONCERN_CATEGORIES, EVENT_OPTIONS, FLAT_OPTIONS } from '@/lib/format';
import type {
  Announcement,
  Concern,
  ConcernStatus,
  CorpusFund,
  EventName,
  MaintenanceRecord,
  PaymentStatus,
  PortalUser,
  ServiceSchedule,
  UserRole,
  Worker,
} from '@/types/portal';

function PasswordInput({
  value,
  onChange,
  required,
  minLength,
  placeholder = 'Enter Password',
}: {
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  minLength?: number;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 text-sm"
      />
      <button
        type="button"
        onClick={() => setShow((prev) => !prev)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
      >
        {show ? (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        )}
      </button>
    </div>
  );
}

/* 1. SUBMIT PRIVATE CONCERN MODAL */
export function RequestModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    category: string;
    subject: string;
    details: string;
    photo: string | null;
  }) => Promise<void>;
}) {
  const [category, setCategory] = useState<string>(CONCERN_CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setCategory(CONCERN_CATEGORIES[0]);
      setSubject('');
      setDetails('');
      setPhoto(null);
    }
  }, [open]);

  if (!open) return null;

  function handleFileChange(file: File | undefined) {
    if (!file) {
      setPhoto(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhoto(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({ category, subject: subject.trim(), details: details.trim(), photo });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Submit Private Concern</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Apartment Concern Category
            </label>
            <select
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {CONCERN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief title of your concern"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Details</label>
            <textarea
              rows={3}
              required
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe location, timing, or issue details..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Photo (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              className="w-full text-xs text-slate-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Concern'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 2. CONCERN SLIDE-OVER DRAWER */
export function ConcernDrawer({
  concern,
  isAdmin,
  workers,
  onClose,
  onUpdateStatus,
  onAssignWorker,
  onAddComment,
}: {
  concern: Concern | null;
  isAdmin: boolean;
  workers: Worker[];
  onClose: () => void;
  onUpdateStatus: (id: string, status: ConcernStatus) => Promise<void>;
  onAssignWorker: (id: string, workerId: string) => Promise<void>;
  onAddComment: (id: string, text: string) => Promise<void>;
}) {
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);

  if (!concern) return null;

  async function handlePostComment() {
    const trimmed = commentText.trim();
    if (!trimmed || !concern) return;
    setPosting(true);
    try {
      await onAddComment(concern.id, trimmed);
      setCommentText('');
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex justify-end">
      <div className="bg-white w-full max-w-md h-full p-6 overflow-y-auto shadow-2xl flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-700">{concern.id}</span>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer"
            >
              &times;
            </button>
          </div>
          <h3 className="text-lg font-bold text-slate-900">{concern.subject}</h3>
          <p className="text-xs text-slate-500">
            {concern.category} • Flat {concern.flat} • {concern.authorName} • {concern.createdAt}
          </p>
          <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            {concern.details}
          </p>
          {concern.photo && (
            <img
              src={concern.photo}
              alt="Attachment"
              className="rounded-xl border border-slate-200 max-h-56 w-full object-cover"
            />
          )}

          {isAdmin && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <label className="block text-xs font-semibold text-slate-600">Status</label>
              <select
                value={concern.status}
                onChange={(e) => onUpdateStatus(concern.id, e.target.value as ConcernStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
              <label className="block text-xs font-semibold text-slate-600">Assign Worker</label>
              <select
                value={concern.assignedWorkerId || ''}
                onChange={(e) => onAssignWorker(concern.id, e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">Unassigned</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-slate-600">Updates &amp; Notes</div>
            {concern.comments.length > 0 ? (
              concern.comments.map((cm, idx) => (
                <div key={cm.id ?? idx} className="bg-slate-50 rounded-lg p-2.5 text-xs">
                  <span className="font-semibold">{cm.by}:</span> {cm.text}
                  <div className="text-[10px] text-slate-400 mt-0.5">{cm.at}</div>
                </div>
              ))
            ) : (
              <div className="text-xs text-slate-400">No updates yet.</div>
            )}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a note..."
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="button"
                disabled={posting}
                onClick={handlePostComment}
                className="px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                Post
              </button>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 mt-6">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* 3. USER / ADMIN ACCOUNT MODAL */
export function MemberModal({
  open,
  editingMember,
  defaultRole = 'member',
  onClose,
  onSave,
}: {
  open: boolean;
  editingMember: PortalUser | null;
  defaultRole?: UserRole;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    role: UserRole;
    name: string;
    flat: string;
    username: string;
    password?: string;
  }) => Promise<void>;
}) {
  const [role, setRole] = useState<UserRole>(defaultRole);
  const [name, setName] = useState('');
  const [flat, setFlat] = useState<string>(FLAT_OPTIONS[0]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingMember) {
      setRole(editingMember.role);
      setName(editingMember.name);
      setFlat(editingMember.flat || (editingMember.role === 'admin' ? 'Office' : FLAT_OPTIONS[0]));
      setUsername(editingMember.username);
      setPassword('');
    } else {
      setRole(defaultRole);
      setName('');
      setFlat(defaultRole === 'admin' ? 'Office' : FLAT_OPTIONS[0]);
      setUsername('');
      setPassword('');
    }
  }, [open, editingMember, defaultRole]);

  if (!open) return null;

  const isRoleAdmin = role === 'admin';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        id: editingMember?.id,
        role,
        name: name.trim(),
        flat: isRoleAdmin ? flat.trim() || 'Office' : flat,
        username: username.trim(),
        password: editingMember ? undefined : password,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">
            {editingMember
              ? isRoleAdmin
                ? 'Edit Admin Account'
                : 'Edit Resident User'
              : isRoleAdmin
              ? 'Create Admin Account'
              : 'Create Resident User'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Account Type</label>
            <select
              value={role}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setRole(nextRole);
                if (nextRole === 'admin') setFlat('Office');
                if (nextRole === 'member' && !FLAT_OPTIONS.includes(flat as (typeof FLAT_OPTIONS)[number])) {
                  setFlat(FLAT_OPTIONS[0]);
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="member">Resident / User</option>
              <option value="admin">Admin (Managing Committee)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {isRoleAdmin ? 'Office / Designation' : 'Flat / Apt'}
              </label>
              {isRoleAdmin ? (
                <input
                  type="text"
                  value={flat}
                  onChange={(e) => setFlat(e.target.value)}
                  placeholder="e.g. Office / Treasurer"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              ) : (
                <select
                  required
                  value={flat}
                  onChange={(e) => setFlat(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {FLAT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            {!editingMember && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Password (min 8 chars)
                </label>
                <PasswordInput
                  minLength={8}
                  required
                  value={password}
                  onChange={setPassword}
                  placeholder="Enter Password"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : isRoleAdmin ? 'Save Admin' : 'Save User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 3B. MONTHLY MAINTENANCE PAYMENT MODAL (NO USERNAME/PASSWORD) */
export function MaintenanceModal({
  open,
  editingRecord,
  defaultFlat,
  onClose,
  onSave,
}: {
  open: boolean;
  editingRecord: MaintenanceRecord | null;
  defaultFlat?: string;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    flat: string;
    billingMonth: string;
    amount: number;
    status: PaymentStatus;
  }) => Promise<void>;
}) {
  const [flat, setFlat] = useState<string>(defaultFlat || FLAT_OPTIONS[0]);
  const [billingMonth, setBillingMonth] = useState('2026-12');
  const [amount, setAmount] = useState('3500');
  const [status, setStatus] = useState<PaymentStatus>('Paid');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingRecord) {
      setFlat(editingRecord.flat);
      setBillingMonth(editingRecord.billingMonth);
      setAmount(String(editingRecord.amount));
      setStatus(editingRecord.status);
    } else {
      setFlat(defaultFlat || FLAT_OPTIONS[0]);
      setBillingMonth(new Date().toISOString().slice(0, 7));
      setAmount('3500');
      setStatus('Paid');
    }
  }, [open, editingRecord, defaultFlat]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        id: editingRecord?.id,
        flat,
        billingMonth,
        amount: Number(amount),
        status,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">
            {editingRecord ? 'Edit Monthly Maintenance' : 'Add Monthly Maintenance'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Flat</label>
              <select
                required
                value={flat}
                onChange={(e) => setFlat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {FLAT_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Month &amp; Year</label>
              <input
                type="month"
                required
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Amount Paid (₹)</label>
              <input
                type="number"
                min={0}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Maintenance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 4. PASSWORD & NAME RESET MODAL */
export function PasswordModal({
  targetUser,
  onClose,
  onSubmit,
}: {
  targetUser: PortalUser | null;
  onClose: () => void;
  onSubmit: (id: string, name: string, password: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (targetUser) {
      setName(targetUser.name);
      setPassword('');
    }
  }, [targetUser]);

  if (!targetUser) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!targetUser) return;
    setSaving(true);
    try {
      await onSubmit(targetUser.id, name.trim(), password);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Reset Name &amp; Password</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Account Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              New Password (minimum 8 characters)
            </label>
            <PasswordInput
              minLength={8}
              required
              value={password}
              onChange={setPassword}
              placeholder="Enter Password"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Updating...' : 'Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 4B. SELF-SERVICE PASSWORD RESET MODAL (FOR ALL LOGGED-IN USERS) */
export function ChangePasswordModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: { currentPassword: string; newPassword: string }) => Promise<void>;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ currentPassword, newPassword });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Reset Your Password</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Current Password
            </label>
            <PasswordInput
              required
              value={currentPassword}
              onChange={setCurrentPassword}
              placeholder="Enter Current Password"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              New Password (minimum 8 characters)
            </label>
            <PasswordInput
              minLength={8}
              required
              value={newPassword}
              onChange={setNewPassword}
              placeholder="Enter New Password"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Confirm New Password
            </label>
            <PasswordInput
              minLength={8}
              required
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Confirm New Password"
            />
          </div>
          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 5. EXPENSE MODAL */
export function ExpenseModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    month: string;
    category: string;
    description: string;
    amount: number;
  }) => Promise<void>;
}) {
  const [month, setMonth] = useState('2026-12');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMonth(new Date().toISOString().slice(0, 7));
      setCategory('');
      setDescription('');
      setAmount('');
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        month,
        category: category.trim(),
        description: description.trim(),
        amount: Number(amount),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Add Monthly Expenditure</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Month</label>
              <input
                type="month"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Lift AMC"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Vendor or bill details"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹)</label>
            <input
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Expense
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 6. WORKER MODAL */
export function WorkerModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: { name: string; role: string; phone: string }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setRole('');
      setPhone('');
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), role: role.trim(), phone: phone.trim() });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Add Worker Contact</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Worker Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Role / Trade</label>
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Electrician, Plumber"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Worker
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 7. ANNOUNCEMENT MODAL */
export function AnnouncementModal({
  open,
  editing,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editing: Announcement | null;
  onClose: () => void;
  onSubmit: (payload: { id?: string; title: string; message: string }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setMessage(editing?.message ?? '');
  }, [open, editing]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ id: editing?.id, title: title.trim(), message: message.trim() });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">
            {editing ? 'Edit Announcement' : 'Add Announcement'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Message</label>
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Notice
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 8. SERVICE SCHEDULE MODAL */
export function ServiceModal({
  open,
  editing,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editing: ServiceSchedule | null;
  onClose: () => void;
  onSubmit: (payload: {
    id?: string;
    title: string;
    frequency: string;
    nextDate: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [frequency, setFrequency] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setFrequency(editing?.frequency ?? '');
    setNextDate(editing?.nextDate ?? '');
  }, [open, editing]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        id: editing?.id,
        title: title.trim(),
        frequency: frequency.trim(),
        nextDate,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">
            {editing ? 'Edit Service Schedule' : 'Add Service Schedule'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Service Name</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lift AMC Inspection"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Frequency</label>
              <input
                type="text"
                required
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                placeholder="Monthly / Quarterly"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Next Date</label>
              <input
                type="date"
                required
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Save Schedule
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 9. CORPUS FUND MODAL */
export function CorpusFundModal({
  open,
  corpusFund,
  onClose,
  onSubmit,
}: {
  open: boolean;
  corpusFund: CorpusFund;
  onClose: () => void;
  onSubmit: (payload: { amount: number; note: string }) => Promise<void>;
}) {
  const [amount, setAmount] = useState('0');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(String(corpusFund.amount ?? 0));
    setNote(corpusFund.note ?? '');
  }, [open, corpusFund]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ amount: Number(amount), note: note.trim() });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Manage Corpus Fund</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Corpus Fund Balance (₹)
            </label>
            <input
              type="number"
              min={0}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Note / Remarks (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Fixed deposit + reserve balance"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Update Corpus Fund'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 10. EXPORT EXCEL BY YEAR & MONTH MODAL */
const MONTH_OPTIONS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export function ExportExcelModal({
  open,
  onClose,
  onExport,
}: {
  open: boolean;
  onClose: () => void;
  onExport: (year: string, month: string) => void;
}) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
  const yearOptions = Array.from({ length: 7 }, (_, i) => String(currentYear - 3 + i));

  const [year, setYear] = useState(String(currentYear));
  const [month, setMonth] = useState(currentMonth);

  useEffect(() => {
    if (open) {
      setYear(String(currentYear));
      setMonth(currentMonth);
    }
  }, [open, currentYear, currentMonth]);

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onExport(year, month);
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Export Monthly Excel</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Select the Year and Month to download maintenance, expenditures, and concerns for that month.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Year</label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Month</label>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              Download .xlsx
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 11. EVENT INCOMING CONTRIBUTION MODAL */
export function EventContributionModal({
  open,
  defaultEvent,
  onClose,
  onSubmit,
}: {
  open: boolean;
  defaultEvent: EventName;
  onClose: () => void;
  onSubmit: (payload: {
    eventName: EventName;
    flat: string;
    contributorName: string;
    amount: number;
    date: string;
  }) => Promise<void>;
}) {
  const [eventName, setEventName] = useState<EventName>(defaultEvent);
  const [flat, setFlat] = useState<string>(FLAT_OPTIONS[0]);
  const [contributorName, setContributorName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setEventName(defaultEvent);
      setFlat(FLAT_OPTIONS[0]);
      setContributorName('');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
    }
  }, [open, defaultEvent]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        eventName,
        flat,
        contributorName: contributorName.trim(),
        amount: Number(amount),
        date,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Add Event Incoming Amount</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Select Event</label>
            <select
              required
              value={eventName}
              onChange={(e) => setEventName(e.target.value as EventName)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {EVENT_OPTIONS.map((ev) => (
                <option key={ev} value={ev}>
                  {ev}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Flat Number</label>
              <select
                required
                value={flat}
                onChange={(e) => setFlat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {FLAT_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
                <option value="External">External / Guest</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Name</label>
              <input
                type="text"
                required
                value={contributorName}
                onChange={(e) => setContributorName(e.target.value)}
                placeholder="Contributor name"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Amount Given (₹)</label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Amount'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* 12. EVENT EXPENSE MODAL */
export function EventExpenseModal({
  open,
  defaultEvent,
  onClose,
  onSubmit,
}: {
  open: boolean;
  defaultEvent: EventName;
  onClose: () => void;
  onSubmit: (payload: {
    eventName: EventName;
    description: string;
    amount: number;
    date: string;
  }) => Promise<void>;
}) {
  const [eventName, setEventName] = useState<EventName>(defaultEvent);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setEventName(defaultEvent);
      setDescription('');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
    }
  }, [open, defaultEvent]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        eventName,
        description: description.trim(),
        amount: Number(amount),
        date,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 drawer-backdrop flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Add Event Expense</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Select Event</label>
            <select
              required
              value={eventName}
              onChange={(e) => setEventName(e.target.value as EventName)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {EVENT_OPTIONS.map((ev) => (
                <option key={ev} value={ev}>
                  {ev}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Expense Description</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Pandal, Sound, Prasad, Decoration"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹)</label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
