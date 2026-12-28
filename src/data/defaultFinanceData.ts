import { FinancialTransaction } from '../types';

export const INITIAL_FINANCE_TRANSACTIONS: FinancialTransaction[] = [
  {
    id: 'tx-1001',

    voucherNo: 'VR-2026-001',

    date: '2026-01-05',

    type: 'income',

    category: 'admission_fee',

    categoryBn: 'New Admission Fee',

    title: 'Form 1 new student admission fees',

    titleBn: 'Form 1 new student admission fees',

    amount: 85000,
    paymentMethod: 'bank',

    reference: 'Bank Deposit Slips #4401-4435',

    status: 'completed',

    note: 'Admission fees for 35 new students',

    createdAt: '2026-01-05T10:30:00Z',

  },
  {
    id: 'tx-1002',

    voucherNo: 'VR-2026-002',

    date: '2026-01-08',

    type: 'expense',

    category: 'stationery_printing',

    categoryBn: 'Stationery & Printing',

    title: 'Printing of annual calendars and admission forms',

    titleBn: 'Printing of annual calendars and admission forms',

    amount: 32400,
    paymentMethod: 'cash',

    reference: 'Printer invoice #892',

    status: 'completed',

    note: '1,200 copies of the academic calendar and forms',

    createdAt: '2026-01-08T11:15:00Z',

  },
  {
    id: 'tx-1003',

    voucherNo: 'VR-2026-003',

    date: '2026-01-12',

    type: 'income',

    category: 'tuition_fee',

    categoryBn: 'Tuition Fees',

    title: 'Monthly tuition fee collection',

    titleBn: 'Monthly tuition fee collection',

    amount: 142000,
    paymentMethod: 'mobile_money',

    reference: 'Mobile money collections batch #01',

    status: 'completed',

    note: 'Tuition collected from all classes (cash and mobile money)',

    createdAt: '2026-01-12T14:00:00Z',

  },
  {
    id: 'tx-1004',

    voucherNo: 'VR-2026-004',

    date: '2026-01-15',

    type: 'expense',

    category: 'utility_bills',

    categoryBn: 'Electricity & Water',

    title: 'Electricity bill payment',

    titleBn: 'Electricity bill payment',

    amount: 8750,
    paymentMethod: 'bank',

    reference: 'Utility bill online payment',

    status: 'completed',

    note: 'Main building and science block',

    createdAt: '2026-01-15T09:20:00Z',

  },
  {
    id: 'tx-1005',

    voucherNo: 'VR-2026-005',

    date: '2026-01-20',

    type: 'expense',

    category: 'salary_payroll',

    categoryBn: 'Staff Salaries',

    title: 'Salaries of school-paid teachers and staff',

    titleBn: 'Salaries of school-paid teachers and staff',

    amount: 98500,
    paymentMethod: 'bank',

    reference: 'Payroll Sheet Jan-2026',

    status: 'completed',

    note: 'Paid by bank transfer from the school account',

    createdAt: '2026-01-20T16:00:00Z',

  },
  {
    id: 'tx-1006',

    voucherNo: 'VR-2026-006',

    date: '2026-01-25',

    type: 'income',

    category: 'donation_grant',

    categoryBn: 'Donations & Grants',

    title: 'Grant from the School Board chair',

    titleBn: 'Grant from the School Board chair',

    amount: 50000,
    paymentMethod: 'bank',

    reference: 'Cheque #982134',

    status: 'completed',

    note: 'Towards renovating the ICT room',

    createdAt: '2026-01-25T12:45:00Z',

  },
  {
    id: 'tx-1007',

    voucherNo: 'VR-2026-007',

    date: '2026-02-02',

    type: 'expense',

    category: 'lab_sports',

    categoryBn: 'Laboratory & Sports',

    title: 'Sports equipment for the annual games (footballs, volleyballs, jerseys)',

    titleBn: 'Sports equipment for the annual games (footballs, volleyballs, jerseys)',

    amount: 18500,
    paymentMethod: 'cash',

    reference: 'Sports shop invoice #412',

    status: 'completed',

    note: 'Equipment for the inter-house games',

    createdAt: '2026-02-02T15:30:00Z',

  },
  {
    id: 'tx-1008',

    voucherNo: 'VR-2026-008',

    date: '2026-02-10',

    type: 'income',

    category: 'exam_fee',

    categoryBn: 'Examination Fees',

    title: 'Term examination fees (Form 1 – Form 5)',

    titleBn: 'Term examination fees (Form 1 – Form 5)',

    amount: 76000,
    paymentMethod: 'mobile_money',

    reference: 'Mobile money collections batch #02',

    status: 'completed',

    note: 'For printing question papers and answer booklets',

    createdAt: '2026-02-10T11:00:00Z',

  },
  {
    id: 'tx-1009',

    voucherNo: 'VR-2026-009',

    date: '2026-02-18',

    type: 'expense',

    category: 'building_maintenance',

    categoryBn: 'Building Maintenance',

    title: 'Repairs to the academic block',

    titleBn: 'Repairs to the academic block',

    amount: 25000,
    paymentMethod: 'cash',

    reference: 'Voucher #BM-88',

    status: 'completed',

    note: 'Mason and painting work',

    createdAt: '2026-02-18T17:10:00Z',

  },
  {
    id: 'tx-1010',

    voucherNo: 'VR-2026-010',

    date: '2026-02-28',

    type: 'expense',

    category: 'events_cultural',

    categoryBn: 'Cultural Events & Days',

    title: 'Youth Day celebration',

    titleBn: 'Youth Day celebration',

    amount: 12000,
    paymentMethod: 'cash',

    reference: 'Decorations and refreshments invoice #21',

    status: 'completed',

    note: 'March-past, cultural show and prize-giving',

    createdAt: '2026-02-28T09:00:00Z',

  },
];
