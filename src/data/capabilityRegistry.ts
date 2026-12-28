import { 
  Users, User, UserCircle, FileText, BookOpen, Settings, Clock, Calendar, Briefcase, Monitor,
  Mail, MessageSquare, Phone, Activity, BarChart, Shield, Download, Database,
  Layers, Clipboard, CreditCard, DollarSign, Wallet, TrendingUp, TrendingDown,
  Home, MapPin, Bell, Globe, Image, Target, UserPlus, UserCheck, CalendarCheck,
  CalendarOff, LogOut, AlertTriangle, Award, GraduationCap, Map, ClipboardList,
  PenTool, CheckCircle, ArrowUpCircle, Building, Coffee, AlertCircle, List,
  PieChart, Heart, Repeat, Landmark, BarChart3, Info, DoorOpen, Package, Archive,
  ShoppingCart, Library, FlaskConical, Bus, Dribbble, Music, Tent, HeartHandshake,
  Network, Trophy, Layout, Newspaper, MonitorPlay, FileInput, BellRing, Share2,
  LayoutDashboard, Settings2, UserCog, Key, ListChecks, DatabaseBackup, Webhook,
  ShieldCheck, Wrench, ArrowRightLeft, IdCard, FileSpreadsheet, FileCheck,
  LayoutGrid, School, Headphones
} from 'lucide-react';
import React from 'react';

export type FeatureStatus = 'implemented' | 'beta' | 'planned';
export type AppRole = 'super_admin' | 'admin' | 'teacher' | 'accountant' | 'staff';

export interface AppModule {
  id: string;
  categoryId: string;
  category?: string;
  titleEn: string;
  titleBn: string;
  descriptionEn?: string;
  descriptionBn?: string;
  icon: React.ElementType;
  path?: string;
  color?: string;
  status: FeatureStatus;
  releaseMilestone: string;
  offlineAutonomous: boolean;
}

export interface AppCategory {
  id: string;
  titleEn: string;
  titleBn: string;
  icon: React.ElementType;
  path: string;
  allowedRoles: AppRole[];
  modules: AppModule[];
}

export const CAPABILITY_REGISTRY: AppCategory[] = [
  {
    id: 'dashboard',

    titleEn: 'Dashboard',

    titleBn: 'Dashboard',

    icon: LayoutDashboard,
    path: '/',

    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],

    modules: []
  },
  {
    id: 'students',

    titleEn: 'Students',

    titleBn: 'Student',

    icon: Users,
    path: '/students',

    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],

    modules: [
      { id: 'admission', categoryId: 'students', category: 'students', titleEn: 'Admission & Enrollment', titleBn: 'Admission and Registration', icon: UserPlus, path: '/students/admission', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'profile', categoryId: 'students', category: 'students', titleEn: 'Student Profile & List', titleBn: 'Student Profile and List', icon: User, path: '/students/list', color: 'bg-emerald-50 text-emerald-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'guardian', categoryId: 'students', category: 'students', titleEn: 'Guardian & Family', titleBn: 'Guardian and or', icon: Users, path: '/students/guardian', color: 'bg-sky-50 text-sky-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'attendance', categoryId: 'students', category: 'students', titleEn: 'Student Attendance', titleBn: 'Student Attendance', icon: CalendarCheck, path: '/students/attendance', color: 'bg-teal-50 text-teal-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'id-card', categoryId: 'students', category: 'students', titleEn: 'Student ID', titleBn: 'Student ID', icon: IdCard, path: '/students/id-card', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'promotion', categoryId: 'students', category: 'students', titleEn: 'Student Promotion', titleBn: 'Student ', descriptionEn: 'Merit-based session promotion, roll assignment & batch rollback', descriptionBn: 'MeritOrder Based Class , Roll determination and Banner RollBanner', icon: TrendingUp, path: '/students/promotion', color: 'bg-emerald-50 text-emerald-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'transfer', categoryId: 'students', category: 'students', titleEn: 'Student Transfer', titleBn: 'Student team', descriptionEn: 'Internal section, shift & group transfer with order PDF', descriptionBn: 'Internal Section,  and Division team And Office Order PDF', icon: ArrowRightLeft, path: '/students/transfer', color: 'bg-violet-50 text-violet-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'withdrawal', categoryId: 'students', category: 'students', titleEn: 'Student Withdrawal', titleBn: 'Student Withdrawal', icon: LogOut, path: '/students/withdrawal', color: 'bg-rose-50 text-rose-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'discipline', categoryId: 'students', category: 'students', titleEn: 'Student Discipline', titleBn: 'Student Discipline', descriptionEn: 'Behavioral incident log, guardian notice & show-cause PDF', descriptionBn: 'Conduct No Registration, Guardian Notice and Reason  ', icon: AlertTriangle, path: '/students/discipline', color: 'bg-amber-50 text-amber-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
      { id: 'followup', categoryId: 'students', category: 'students', titleEn: 'Student Follow-up', titleBn: 'Student Up', icon: UserCheck, path: '/students/followup', color: 'bg-rose-50 text-rose-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'scholarship', categoryId: 'students', category: 'students', titleEn: 'Scholarship & Stipend', titleBn: 'Scholarship and Stipend', icon: Award, path: '/students/scholarships', color: 'bg-amber-50 text-amber-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'alumni', categoryId: 'students', category: 'students', titleEn: 'Alumni', titleBn: 'whichNo', descriptionEn: 'Graduated student directory, career tracking & ERP auto-sync', descriptionBn: ' Student , HigherEducation and Profession Information Save/Preserve', icon: GraduationCap, path: '/students/alumni', color: 'bg-cyan-50 text-cyan-700', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'academic',

    titleEn: 'Academic',

    titleBn: 'Academic',

    icon: BookOpen,
    path: '/academic',

    allowedRoles: ['super_admin', 'admin', 'teacher'],

    modules: [
      { id: 'class-section', categoryId: 'academic', category: 'academic', titleEn: 'Class & Section', titleBn: 'class and section', icon: Layers, color: 'bg-emerald-50 text-emerald-600', path: '/academic/class-section', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'curriculum', categoryId: 'academic', category: 'academic', titleEn: 'Curriculum', titleBn: 'EducationOrder', icon: Map, color: 'bg-teal-50 text-teal-600', path: '/academic/curriculum', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'hr',

    titleEn: 'Human Resources',

    titleBn: 'Human Resources',

    icon: UserCircle,
    path: '/hr',

    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],

    modules: [
      { id: 'profile', categoryId: 'hr', category: 'hr', titleEn: 'Profile', titleBn: 'Profile', icon: User, path: '/hr', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'staff', categoryId: 'hr', category: 'hr', titleEn: 'Staff', titleBn: '', icon: Users, path: '/hr', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'committee',

    titleEn: 'School Board & PTA',

    titleBn: 'School Board & PTA',

    icon: ShieldCheck,
    path: '/committee',

    allowedRoles: ['super_admin', 'admin', 'teacher', 'staff'],

    modules: [
      { id: 'managing-committee', categoryId: 'committee', category: 'admin', titleEn: 'School Board', titleBn: 'School Board', icon: ShieldCheck, path: '/committee', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'examination',

    titleEn: 'Examination',

    titleBn: 'Exam',

    icon: FileCheck,
    path: '/exam',

    allowedRoles: ['super_admin', 'admin', 'teacher'],

    modules: [
      { id: 'exam-settings', categoryId: 'examination', category: 'exam', titleEn: 'Exam Settings', titleBn: 'Exam Settings', icon: Settings2, color: 'bg-indigo-50 text-indigo-600', path: '/exam/settings', descriptionEn: 'Exam terms, sessions & grading policy', descriptionBn: 'Exams  and Session, Grade ', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'exam-routine', categoryId: 'examination', category: 'exam', titleEn: 'Exam Routine', titleBn: 'Exams Routine', icon: Calendar, color: 'bg-blue-50 text-blue-600', path: '/exam/routine', descriptionEn: 'Exam dates, times & printable routine sheet', descriptionBn: 'Exams Time Date and Time, Print Routine Sheet', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'finance',

    titleEn: 'Finance',

    titleBn: 'Finance & Accounts',

    icon: DollarSign,
    path: '/finance',

    allowedRoles: ['super_admin', 'admin', 'accountant'],

    modules: [
      { id: 'chart', categoryId: 'finance', category: 'finance', titleEn: 'Accounts', titleBn: 'Account Sector (Chart of Accounts)', icon: List, path: '/finance?tab=accounts', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'fees', categoryId: 'finance', category: 'finance', titleEn: 'Fees', titleBn: ' ', icon: CreditCard, path: '/finance?tab=fees', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'testimonial',

    titleEn: 'Leaving Certificates',

    titleBn: 'Leaving Certificates',

    icon: Award,
    path: '/testimonial',

    allowedRoles: ['super_admin', 'admin', 'teacher'],

    modules: [
      { id: 'testimonial-issue', categoryId: 'testimonial', category: 'testimonial', titleEn: 'Testimonial & Verification', titleBn: 'Testimonial and Verification', icon: Award, path: '/testimonial', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'reports',

    titleEn: 'Reports',

    titleBn: 'Reports',

    icon: BarChart3,
    path: '/reports',

    allowedRoles: ['super_admin', 'admin', 'accountant', 'teacher'],

    modules: [
      { id: 'dashboard', categoryId: 'reports', category: 'reports', titleEn: 'Executive Dashboard', titleBn: ' Dashboard', icon: LayoutDashboard, path: '/reports?tab=executive', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'student-rep', categoryId: 'reports', category: 'reports', titleEn: 'Student Reports', titleBn: 'Student Reports', icon: Users, path: '/reports?tab=generator', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'communication',

    titleEn: 'Communication',

    titleBn: 'Communication',

    icon: MessageSquare,
    path: '/communication',

    allowedRoles: ['super_admin', 'admin', 'teacher'],

    modules: [
      { id: 'messaging', categoryId: 'communication', category: 'communication', titleEn: 'Messaging, Notices & Circulars', titleBn: 'orthat, Notice and Document/Letter', icon: MessageSquare, path: '/communication', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'activities',

    titleEn: 'Co-Curricular',

    titleBn: 'Co--Order',

    icon: Trophy,
    path: '/activities',

    allowedRoles: ['super_admin', 'admin', 'teacher', 'staff'],

    modules: [
      { id: 'cca-plan', categoryId: 'activities', category: 'activities', titleEn: 'Annual Plan & Events', titleBn: 'callNo and Activities', icon: Trophy, path: '/activities', color: 'bg-teal-50 text-teal-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'cca-clubs', categoryId: 'activities', category: 'activities', titleEn: 'Clubs & Scouts', titleBn: 'Club and Scout', icon: Shield, path: '/activities', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'cca-competitions', categoryId: 'activities', category: 'activities', titleEn: 'Competitions & Results', titleBn: 'Competition and Results', icon: Award, path: '/activities', color: 'bg-amber-50 text-amber-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'cca-assembly', categoryId: 'activities', category: 'activities', titleEn: 'Daily Assembly', titleBn: 'Daily Assembly', icon: FileCheck, path: '/activities', color: 'bg-blue-50 text-blue-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'institution',

    titleEn: 'Institution',

    titleBn: 'Institution',

    icon: School,
    path: '/institution',

    allowedRoles: ['super_admin', 'admin'],

    modules: [
      { id: 'info', categoryId: 'institution', category: 'institution', titleEn: 'Institute Information', titleBn: 'Institutions Information', icon: Info, path: '/institution/settings', color: 'bg-blue-50 text-blue-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'address', categoryId: 'institution', category: 'institution', titleEn: 'Address & Location Data', titleBn: 'Address and  to data', icon: MapPin, path: '/institution/address', color: 'bg-emerald-50 text-emerald-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'master-data', categoryId: 'institution', category: 'institution', titleEn: 'Master Data Settings', titleBn: 'Months data Settings', icon: Layers, path: '/institution/master-data', color: 'bg-amber-50 text-amber-600', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'hostel', categoryId: 'institution', category: 'institution', titleEn: 'Hostel & Dormitory Management', titleBn: ' and or Management', descriptionEn: 'Buildings, rooms, seat allocation & monthly fee billing', descriptionBn: ' Building, ,  Allocation and Month to or  bill', icon: Home, path: '/institution/hostel', color: 'bg-indigo-50 text-indigo-600', status: 'implemented', releaseMilestone: 'v1.2 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'website',

    titleEn: 'Website Management',

    titleBn: 'and whichMaynt',

    icon: Globe,
    path: '/website',

    allowedRoles: ['super_admin', 'admin'],

    modules: [
      { id: 'website-overview', categoryId: 'website', category: 'website', titleEn: 'Overview & Publishing', titleBn: 'Summary and PublicationNo', icon: Globe, path: '/website', color: 'bg-emerald-50 text-emerald-700', status: 'implemented', releaseMilestone: 'v1.1 (Live)', offlineAutonomous: true },
      { id: 'website-content', categoryId: 'website', category: 'website', titleEn: 'Pages, Notices & Gallery', titleBn: ', Notice and Gallery', icon: Newspaper, path: '/website', color: 'bg-sky-50 text-sky-700', status: 'implemented', releaseMilestone: 'v1.1 (Live)', offlineAutonomous: true },
      { id: 'website-deploy', categoryId: 'website', category: 'website', titleEn: 'Static & Hosting Deployment', titleBn: 'Maynt and ', icon: Share2, path: '/website', color: 'bg-indigo-50 text-indigo-700', status: 'implemented', releaseMilestone: 'v1.1 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'system',

    titleEn: 'System',

    titleBn: 'system',

    icon: Settings,
    path: '/system',

    allowedRoles: ['super_admin'],
    modules: [
      { id: 'users', categoryId: 'system', category: 'system', titleEn: 'User Accounts', titleBn: 'Doer Account', icon: Users, path: '/system', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
      { id: 'roles', categoryId: 'system', category: 'system', titleEn: 'Roles & Permissions', titleBn: 'Roll and ', icon: UserCog, path: '/system', status: 'implemented', releaseMilestone: 'v1.0 (Live)', offlineAutonomous: true },
    ]
  },
  {
    id: 'support',

    titleEn: 'Support',

    titleBn: 'support',

    icon: Headphones,
    path: '/support',

    allowedRoles: ['super_admin', 'admin', 'teacher', 'accountant', 'staff'],

    modules: []
  }
];

export function getSidebarNavigation(role: AppRole): AppCategory[] {
  return CAPABILITY_REGISTRY.filter(cat => cat.allowedRoles.includes(role));
}

export function getModulesByCategory(categoryId: string): AppModule[] {
  const aliasMap: Record<string, string> = {
    exam: 'examination',

    admin: 'committee',

    activity: 'activities',

  };
  const resolvedId = aliasMap[categoryId] || categoryId;
  const category = CAPABILITY_REGISTRY.find(c => c.id === categoryId || c.id === resolvedId);
  if (category && category.modules.length > 0) {
    return category.modules;
  }
  return CAPABILITY_REGISTRY.flatMap(c => c.modules).filter(
    m => m.categoryId === categoryId || m.category === categoryId
  );
}

export function getModuleById(moduleId: string): AppModule | undefined {
  for (const cat of CAPABILITY_REGISTRY) {
    const mod = cat.modules.find(m => m.id === moduleId || m.id.endsWith(`-${moduleId}`));
    if (mod) return mod;
  }
  return undefined;
}

export function getModuleStats() {
  let total = 0, implemented = 0, beta = 0, planned = 0;
  CAPABILITY_REGISTRY.forEach(cat => {
    cat.modules.forEach(m => {
      total++;
      if (m.status === 'implemented') implemented++;
      if (m.status === 'beta') beta++;
      if (m.status === 'planned') planned++;
    });
  });
  return { total, implemented, beta, planned };
}
