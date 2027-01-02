export type UserRole = 'admin' | 'member';
export type PaymentStatus = 'Paid' | 'Pending' | 'Overdue';
export type ConcernStatus = 'Open' | 'In Progress' | 'Resolved';

export interface PortalUser {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  flat: string;
  maintenanceAmount: number;
  billingMonth: string;
  status: PaymentStatus;
}

export interface ConcernComment {
  id?: number;
  by: string;
  text: string;
  at: string;
}

export interface Concern {
  id: string;
  userId: string;
  flat: string;
  authorName: string;
  category: string;
  subject: string;
  details: string;
  status: ConcernStatus;
  assignedWorkerId: string;
  createdAt: string;
  photo: string | null;
  comments: ConcernComment[];
}

export interface Expense {
  id: string;
  month: string;
  category: string;
  description: string;
  amount: number;
}

export interface Worker {
  id: string;
  name: string;
  role: string;
  phone: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  date: string;
}

export interface ServiceSchedule {
  id: string;
  title: string;
  frequency: string;
  nextDate: string;
}

export interface CorpusFund {
  amount: number;
  note: string;
  updatedAt: string;
}

export interface MaintenanceRecord {
  id: string;
  flat: string;
  billingMonth: string;
  amount: number;
  status: PaymentStatus;
}

export type EventName = 'Vinayak Chaturthi' | 'Dusshera' | 'New Year' | 'Diwali';

export interface EventContribution {
  id: string;
  eventName: EventName;
  flat: string;
  contributorName: string;
  amount: number;
  date: string;
}

export interface EventExpense {
  id: string;
  eventName: EventName;
  description: string;
  amount: number;
  date: string;
}
