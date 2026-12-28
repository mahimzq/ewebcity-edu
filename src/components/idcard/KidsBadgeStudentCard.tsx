import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BookOpen, Lightbulb, Pencil, Star, User } from 'lucide-react';
import { Student, Institution, StudentIdCardSettings } from '../../types';
import { useAppStore } from '../../store/useAppStore';

interface Props { student: Student; institution: Institution; settings: StudentIdCardSettings; side: 'front' | 'back' }

/**
 * "Bright badge" student card: a friendly white card for younger pupils with a blue header and shield crest,
 * a large first name, class line, a small details grid and a scannable code. Original eWebCity Edu design.
 * Same size as the classic card, so both print on the same sheet.
 */
export const KidsBadgeStudentCard: React.FC<Props> = ({ student, institution, settings, side }) => {
  const staff = useAppStore((s) => s.staff);
  const classTeachers = useAppStore((s: any) => s.classTeacherAssignments) as any[] | undefined;
  const blue = settings.primaryColor && !/^#0b2e6b$/i.test(settings.primaryColor) ? settings.primaryColor : '#1668E3';
  const navy = '#0B2E6B';
  const anyS = student as any; const inst = institution as any;
  const school = String(inst.name || inst.nameEn || inst.nameBn || 'School');
  const id = String(anyS.studentId || anyS.admissionNo || student.id || '');
  const klass = [anyS.class || anyS.className, anyS.section].filter(Boolean).join(' · ');
  const year = String(anyS.session || anyS.year || anyS.admissionYear || new Date().getFullYear());
  const photo = settings.showPhoto !== false ? (anyS.photo || anyS.photoUrl) : '';
  const teacherId = (classTeachers || []).find((a) => a?.status !== 'inactive' && String(a?.className || '').toLowerCase() === String(anyS.class || '').toLowerCase() && (!a?.sectionName || String(a.sectionName).toLowerCase() === String(anyS.section || '').toLowerCase()))?.teacherId;
  const teacher = teacherId ? (staff as any[]).find((x) => x.id === teacherId)?.name || '' : '';
  const phone = String(settings.emergencyContactNumber || anyS.guardianMobile || anyS.fatherMobile || anyS.motherMobile || '');
  const guardian = String(anyS.guardianName || anyS.fatherName || anyS.motherName || '');
  const initials = school.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  const card: React.CSSProperties = {
    width: '54mm', height: '85.6mm', minWidth: '54mm', minHeight: '85.6mm', maxWidth: '54mm', maxHeight: '85.6mm', boxSizing: 'border-box', borderRadius: '3.6mm', overflow: 'hidden', position: 'relative', background: '#ffffff',
    fontFamily: settings.fontFamily && settings.fontFamily !== 'default' ? settings.fontFamily : 'inherit', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact',
  } as React.CSSProperties;
  const frame = `id-card-element select-none border ${settings.showCutMarks ? 'border-slate-300 border-dashed' : 'border-slate-200'}`;

  const Crest = ({ size }: { size: number }) => (
    <div style={{ width: size, height: size * 1.12 }} className="relative shrink-0">
      <svg viewBox="0 0 40 45" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <path d="M20 1.5 37 7v15c0 10.5-7 17.5-17 21.5C10 39.500 3 32.500 3 22V7z" fill="#ffffff" stroke="#FFD34E" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pb-[8%]">
        {inst.logoUrl ? <img src={inst.logoUrl} alt="" className="w-[62%] h-[62%] object-contain" />
          : <span className="font-bold" style={{ color: blue, fontSize: size * 0.34 }}>{initials}</span>}
      </div>
    </div>
  );
  const Field = ({ label, value }: { label: string; value: string; key?: React.Key }) => (
    <div className="min-w-0">
      <div className="uppercase font-bold tracking-wider" style={{ fontSize: 5.4, color: '#7A8AA6' }}>{label}</div>
      <div className="font-bold truncate" style={{ fontSize: 8.2, color: navy }}>{value || '—'}</div>
    </div>
  );

  if (side === 'back') {
    return (
      <div className={frame} style={card}>
        <div className="absolute inset-x-0 top-0" style={{ height: '13mm', background: blue }} />
        <svg className="absolute left-0 w-full" style={{ top: '11.5mm', height: '4mm' }} viewBox="0 0 204 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h204v6C150 18 60 18 0 6z" fill={blue} /><path d="M0 9c60 12 150 12 204 0" stroke="#FFD34E" strokeWidth="1.6" fill="none" /></svg>
        <div className="relative flex items-center gap-2 px-3" style={{ height: '13mm' }}>
          <Crest size={24} />
          <div className="min-w-0 text-white">
            <div className="font-bold leading-tight truncate" style={{ fontSize: 9 }}>{school}</div>
            <div className="opacity-90" style={{ fontSize: 6 }}>Student card · {year}</div>
          </div>
        </div>
        <div className="relative px-3.5" style={{ marginTop: '5mm' }}>
          <div className="rounded-[2.4mm] px-3 py-2.5 grid grid-cols-1 gap-2" style={{ background: '#F3F8FF', border: '1px solid #DCE8FB' }}>
            <Field label="Parent or guardian" value={guardian} />
            <Field label="Emergency contact" value={phone} />
            <Field label="Blood group" value={String(anyS.bloodGroup || '')} />
          </div>
        </div>
        <div className="absolute inset-x-0 flex flex-col items-center" style={{ bottom: '12.5mm' }}>
          <div className="rounded-[2mm] p-1.5 bg-white" style={{ border: `1.5px solid ${blue}` }}><QRCodeSVG value={id || 'student'} size={58} level="M" fgColor={navy} /></div>
          <div className="mt-1 font-mono font-bold tracking-widest" style={{ fontSize: 7, color: navy }}>{id}</div>
        </div>
        <div className="absolute inset-x-0 bottom-0 text-center text-white px-3 flex flex-col justify-center" style={{ height: '10.5mm', background: navy }}>
          <div className="font-semibold" style={{ fontSize: 6.2 }}>If found, please return this card to the school.</div>
          <div className="opacity-90 truncate" style={{ fontSize: 5.6 }}>{[inst.address, inst.phone || inst.mobile].filter(Boolean).join(' · ')}</div>
        </div>
      </div>
    );
  }

  const first = String(student.name || '').trim().split(/\s+/)[0] || '';
  const rest = String(student.name || '').trim().split(/\s+/).slice(1).join(' ');
  return (
    <div className={frame} style={card}>
      {/* Header */}
      <div className="absolute inset-x-0 top-0" style={{ height: '22mm', background: `linear-gradient(90deg, ${blue}, #2F8BFF)` }} />
      <div className="absolute rounded-full" style={{ width: '26mm', height: '26mm', right: '-9mm', top: '-10mm', background: '#ffffff', opacity: 0.12 }} />
      <svg className="absolute left-0 w-full" style={{ top: '21.8mm', height: '5mm' }} viewBox="0 0 204 20" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="kb-wave" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={blue} /><stop offset="1" stopColor="#2F8BFF" /></linearGradient></defs><path d="M0 0h204v4C150 22 60 22 0 4z" fill="url(#kb-wave)" /><path d="M0 8c60 18 150 18 204 0" stroke="#FFD34E" strokeWidth="2" fill="none" /></svg>
      <div className="relative flex items-center gap-2 px-3 pt-2">
        <Crest size={27} />
        <div className="min-w-0 text-white">
          <div className="font-bold leading-[1.12]" style={{ fontSize: 9.6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{school}</div>
          <div className="uppercase tracking-[0.14em] font-semibold opacity-95 mt-0.5" style={{ fontSize: 5.6 }}>Student ID · {year}</div>
        </div>
      </div>
      {/* Playful marks */}
      <Pencil className="absolute" style={{ left: '4mm', top: '30mm', width: '4.2mm', height: '4.2mm', color: '#FFB020', transform: 'rotate(-18deg)' }} aria-hidden="true" />
      <Star className="absolute" style={{ right: '4.5mm', top: '28mm', width: '3.6mm', height: '3.6mm', color: '#FFD34E', fill: '#FFD34E' }} aria-hidden="true" />
      <BookOpen className="absolute" style={{ right: '4mm', top: '41mm', width: '4.2mm', height: '4.2mm', color: '#22B573' }} aria-hidden="true" />
      <Lightbulb className="absolute" style={{ left: '4.5mm', top: '42mm', width: '3.8mm', height: '3.8mm', color: '#FF6FA5' }} aria-hidden="true" />
      {/* Photo */}
      <div className="absolute left-1/2 -translate-x-1/2 rounded-full p-[1.1mm]" style={{ top: '15.5mm', width: '27mm', height: '27mm', background: 'linear-gradient(135deg, #FFD34E, #FF9F1C)', boxShadow: '0 2mm 5mm rgba(22,104,227,0.25)' }}>
        <div className="w-full h-full rounded-full bg-white p-[0.7mm]">
          <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center" style={{ background: '#EAF3FF' }}>
            {photo ? <img src={photo} alt="" className="w-full h-full object-cover" /> : <User style={{ width: '11mm', height: '11mm', color: '#9DB7DE' }} aria-hidden="true" />}
          </div>
        </div>
      </div>
      {/* Name and class */}
      <div className="absolute inset-x-0 text-center px-3" style={{ top: '43.6mm' }}>
        <div className="font-bold leading-none truncate" style={{ fontSize: 17, color: navy }}>{first}</div>
        {rest && <div className="font-semibold truncate mt-0.5" style={{ fontSize: 8.6, color: '#3D5380' }}>{rest}</div>}
        {klass && <div className="inline-block mt-1.5 rounded-full text-white font-bold px-3 py-[1.2px]" style={{ fontSize: 7.6, background: blue }}>{klass}</div>}
      </div>
      {/* Details */}
      <div className="absolute inset-x-3" style={{ bottom: '10.5mm' }}>
        <div className="rounded-[2.2mm] px-2.5 py-1.5 grid grid-cols-2 gap-x-2 gap-y-1" style={{ background: '#F3F8FF', border: '1px solid #DCE8FB' }}>
          <Field label="Student no." value={id} />
          <Field label="Roll" value={String(anyS.roll || '')} />
          <Field label="Class teacher" value={teacher} />
          <Field label="School year" value={year} />
        </div>
      </div>
      {/* Footer stripe */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-3 text-white" style={{ height: '8mm', background: navy }}>
        <span className="font-bold uppercase tracking-[0.18em]" style={{ fontSize: 6.4 }}>Student</span>
        <span className="flex gap-[1.2mm]" aria-hidden="true">{['#FFD34E', '#22B573', '#FF6FA5', '#2F8BFF'].map((c) => <span key={c} className="rounded-full" style={{ width: '1.8mm', height: '1.8mm', background: c }} />)}</span>
      </div>
    </div>
  );
};
