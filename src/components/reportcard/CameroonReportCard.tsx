/**
 * Cameroon Primary School Progress Report Booklet
 * In conformity with the 2018 MINEDUB Curriculum
 * English edition (anglophone) and French edition (francophone)
 */
import React, { useRef } from 'react';
import { Printer, ArrowLeft } from 'lucide-react';
import { getActiveCountryProfile } from '../../constants/countryProfiles';

export interface ReportCardStudent {
  name: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  photo?: string;
  className: string;
  level: string;
  schoolYear: string;
  classTeacher?: string;
  healthStatus?: string;
}

export interface ReportCardSchool {
  name: string;
  logo?: string;
  subdivision?: string;
  division?: string;
  region?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface CompetenceSubject {
  code: string;
  name: string;
  totalMarks: number;
  evaluationTypes: string[];
}

export interface CompetenceArea {
  number: number;
  title: string;
  totalMarks: number;
  subjects: CompetenceSubject[];
}

interface Props {
  student: ReportCardStudent;
  school: ReportCardSchool;
  competences?: CompetenceArea[];
  onBack?: () => void;
  /** 'fr' prints the francophone (French) edition. Defaults to the active country's report language. */
  lang?: 'en' | 'fr';
}

const LABELS = {
  en: {
    back: 'Back to list', print: 'Print / Save as PDF', reportCard: 'Report Card',
    tip: '{L.tip}',
    title: ['PRIMARY SCHOOL PROGRESS', 'REPORT BOOKLET'], conformity: 'IN CONFORMITY WITH THE 2018 MINEDUB CURRICULUM',
    pupil: 'NAME OF PUPIL', birth: 'DATE AND PLACE OF BIRTH', school: 'NAME OF SCHOOL', subdivision: 'SUB-DIVISION',
    division: 'DIVISION', region: 'REGION', health: 'HEALTH STATUS', photo: 'PHOTO',
    noteTitle: 'NOTE TO TEACHERS AND PARENTS',
    note1: "The purpose of this progress report booklet is to record evidence of the learner's progress.",
    note2: 'It is to be used in conformity with the 2018 MINEDUB Curriculum for Anglophone Primary Schools, Level I (Class 1 and Class 2) and Level II (Class 3 to Class 6).',
    scale: 'Annual scale (out of 20):',
    bands: [
      ['C', '0 to 10/20', 'Competences Not Acquired (CNA)'],
      ['B', '11 to 14/20', 'Competences in the Process of Acquisition (CPA)'],
      ['A', '15 to 17/20', 'Competences Acquired (CA)'],
      ['A+', '18 to 20/20', 'Expert (Exp)'],
    ],
    abbr: ['MK', 'Mark', 'AP', 'Appreciation'], nb: 'N.B: Parents are requested to sign the report cards at the end of each term.',
    level: 'LEVEL', cls: 'CLASS', year: 'SCHOOL YEAR', teacher: 'CLASS TEACHER', competence: 'COMPETENCE', competences: 'COMPETENCES',
    marks: 'MARKS', marksLower: 'marks', term: 'TERM', terms: ['FIRST', 'SECOND', 'THIRD'], annualTotal: ['An.', 'Total'],
    annualAppreciation: 'Annual appreciation', month: 'MONTH', evalTypes: 'EVAL. TYPES', mk: 'MK', total: 'TOTAL',
    appreciation: 'APPRECIATION', grandTotal: 'GRAND TOTAL', generalAppreciation: 'GENERAL APPRECIATION',
    appr: ['SNA', 'SPA', 'SA', 'Exp'], signatures: ['Class Teacher', 'Head Teacher', 'Parent / Guardian'], sign: 'Signature & Date',
  },
  fr: {
    back: 'Retour à la liste', print: 'Imprimer / Enregistrer en PDF', reportCard: 'Bulletin',
    tip: 'Astuce : choisissez A4, marges « Par défaut », cochez « Graphiques d’arrière-plan ».',
    title: ['LIVRET SCOLAIRE', "DE L'ÉCOLE PRIMAIRE"], conformity: 'CONFORME AU CURRICULUM MINEDUB 2018',
    pupil: "NOM DE L'ÉLÈVE", birth: 'DATE ET LIEU DE NAISSANCE', school: "NOM DE L'ÉCOLE", subdivision: 'ARRONDISSEMENT',
    division: 'DÉPARTEMENT', region: 'RÉGION', health: 'ÉTAT DE SANTÉ', photo: 'PHOTO',
    noteTitle: 'NOTE AUX ENSEIGNANTS ET AUX PARENTS',
    note1: "Ce livret scolaire sert à consigner les preuves des progrès de l'élève.",
    note2: "Il s'utilise conformément au curriculum MINEDUB 2018 de l'enseignement primaire francophone, Niveau I (SIL et CP), Niveau II (CE1 et CE2) et Niveau III (CM1 et CM2).",
    scale: 'Échelle annuelle (sur 20) :',
    bands: [
      ['C', '0 à 10/20', 'Compétences Non Acquises (CNA)'],
      ['B', '11 à 14/20', "Compétences en Cours d'Acquisition (CECA)"],
      ['A', '15 à 17/20', 'Compétences Acquises (CA)'],
      ['A+', '18 à 20/20', 'Expert (Exp)'],
    ],
    abbr: ['N', 'Note', 'AP', 'Appréciation'], nb: 'N.B. : Les parents sont priés de signer le bulletin à la fin de chaque trimestre.',
    level: 'NIVEAU', cls: 'CLASSE', year: 'ANNÉE SCOLAIRE', teacher: 'ENSEIGNANT(E)', competence: 'COMPÉTENCE', competences: 'COMPÉTENCES',
    marks: 'POINTS', marksLower: 'points', term: 'TRIMESTRE', terms: ['PREMIER', 'DEUXIÈME', 'TROISIÈME'], annualTotal: ['Total', 'an.'],
    annualAppreciation: 'Appréciation annuelle', month: 'MOIS', evalTypes: "TYPES D'ÉVAL.", mk: 'N', total: 'TOTAL',
    appreciation: 'APPRÉCIATION', grandTotal: 'TOTAL GÉNÉRAL', generalAppreciation: 'APPRÉCIATION GÉNÉRALE',
    appr: ['CNA', 'CECA', 'CA', 'Exp'], signatures: ["L'Enseignant(e)", 'Le Directeur / La Directrice', 'Le Parent / Tuteur'], sign: 'Signature et date',
  },
} as const;

const DEFAULT_COMPETENCES_FR: CompetenceArea[] = [
  {
    number: 1,
    title: 'COMMUNIQUER EN FRANÇAIS, EN ANGLAIS ET DANS UNE LANGUE NATIONALE',
    totalMarks: 100,
    subjects: [
      { code: '1A', name: 'Communiquer en français', totalMarks: 40, evaluationTypes: ['1 : Oral – 20 pts', '2 : Écrit – 15 pts', '3 : Savoir-être – 5 pts'] },
      { code: '1B', name: 'Communiquer en anglais', totalMarks: 40, evaluationTypes: ['1 : Oral – 20 pts', '2 : Écrit – 15 pts', '3 : Savoir-être – 5 pts'] },
      { code: '1C', name: 'Communiquer dans une langue nationale', totalMarks: 20, evaluationTypes: ['1 : Oral – 15 pts', '2 : Savoir-être – 5 pts'] },
    ],
  },
  {
    number: 2,
    title: 'UTILISER LES NOTIONS DE BASE EN MATHÉMATIQUES, SCIENCES ET TECHNOLOGIE',
    totalMarks: 60,
    subjects: [
      { code: '2A', name: 'Utiliser les notions de base en mathématiques', totalMarks: 30, evaluationTypes: ['1 : Oral – 10 pts', '2 : Écrit – 15 pts', '4 : Pratique – 5 pts'] },
      { code: '2B', name: 'Utiliser les notions de base en sciences et technologie', totalMarks: 30, evaluationTypes: ['1 : Oral – 5 pts', '2 : Écrit – 15 pts', '4 : Pratique – 10 pts'] },
    ],
  },
  {
    number: 3,
    title: 'PRATIQUER LES VALEURS SOCIALES ET CITOYENNES',
    totalMarks: 30,
    subjects: [
      { code: '3A', name: 'Histoire / Géographie / Éducation à la citoyenneté', totalMarks: 20, evaluationTypes: ['1 : Oral – 10 pts', '2 : Écrit – 10 pts'] },
      { code: '3B', name: 'Éducation physique et sportive', totalMarks: 10, evaluationTypes: ['1 : Pratique – 10 pts'] },
    ],
  },
  {
    number: 4,
    title: 'FAIRE PREUVE DE CRÉATIVITÉ ET DE SENS ARTISTIQUE',
    totalMarks: 10,
    subjects: [
      { code: '4A', name: 'Arts plastiques / Artisanat / Musique', totalMarks: 10, evaluationTypes: ['1 : Pratique – 10 pts'] },
    ],
  },
];

const DEFAULT_COMPETENCES: CompetenceArea[] = [
  {
    number: 1,
    title: 'COMMUNICATE IN ENGLISH, FRENCH AND ONE NATIONAL LANGUAGE',

    totalMarks: 100,
    subjects: [
      { code: '1A', name: 'Communicate in English', totalMarks: 40, evaluationTypes: ['1: Oral – 20 mks', '2: Written – 15 mks', '3: Attitude – 5 mks'] },
      { code: '1B', name: 'Communicate in French', totalMarks: 40, evaluationTypes: ['1: Oral – 20 mks', '2: Ecrit – 15 mks', '3: Savoir être – 5 mks'] },
      { code: '1C', name: 'Communicate in one national language', totalMarks: 20, evaluationTypes: ['1: Oral – 15 mks', '2: Attitude – 5 mks'] },
    ],
  },
  {
    number: 2,
    title: 'USE BASIC NOTIONS IN MATHEMATICS, SCIENCE AND TECHNOLOGY',

    totalMarks: 60,
    subjects: [
      { code: '2A', name: 'Use basic notions in Mathematics', totalMarks: 30, evaluationTypes: ['1: Oral – 10 mks', '2: Written – 15 mks', '4: Practical – 3 mks', '3: Attitude – 2 mks'] },
      { code: '2B', name: 'Use basic notions in science and technology', totalMarks: 30, evaluationTypes: ['1: Oral – 5 mks', '2: Written – 15 mks', '4: Practical – 5 mks', '3: Attitude – 5 mks'] },
    ],
  },
  {
    number: 3,
    title: 'PRACTISE SOCIAL AND CITIZENSHIP VALUES',

    totalMarks: 30,
    subjects: [
      { code: '3A', name: 'History / Geography / Citizenship', totalMarks: 20, evaluationTypes: ['1: Oral – 10 mks', '2: Written – 10 mks'] },
      { code: '3B', name: 'Physical Education / Sports', totalMarks: 10, evaluationTypes: ['1: Practical – 10 mks'] },
    ],
  },
  {
    number: 4,
    title: 'DEMONSTRATE CREATIVE AND ARTISTIC SENSE',

    totalMarks: 10,
    subjects: [
      { code: '4A', name: 'Arts / Crafts / Music', totalMarks: 10, evaluationTypes: ['1: Practical – 10 mks'] },
    ],
  },
];

export const CameroonReportCard: React.FC<Props> = ({ student, school, competences, onBack, lang }) => {
  const language: 'en' | 'fr' = lang || getActiveCountryProfile().reportLanguage;
  const L = LABELS[language];
  const rc = competences && competences.length > 0 ? competences : language === 'fr' ? DEFAULT_COMPETENCES_FR : DEFAULT_COMPETENCES;
  const totalMax = rc.reduce((s, c) => s + c.totalMarks, 0);

  const handlePrint = () => window.print();

  const thCls = 'border border-slate-400 px-0.5 py-0.5 text-center';
  const tdCls = 'border border-slate-400 px-0.5 py-1 text-center';

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900">
      {/* Toolbar */}
      <div className="sticky top-0 z-10 bg-slate-800 text-white px-6 py-3 flex items-center gap-4 print:hidden">
        {onBack && (
          <button onClick={onBack} className="flex items-center gap-2 hover:text-indigo-300">
            <ArrowLeft className="w-4 h-4" /> {L.back}
          </button>
        )}
        <button onClick={handlePrint} className="ewc-btn ewc-btn-secondary">
          <Printer className="w-4 h-4" /> {L.print}
        </button>
        <span className="text-sm font-medium">{student.name} - {L.reportCard} {student.schoolYear}</span>
        <span className="text-xs text-slate-400 ml-auto">Tip: choose A4, margins "Default", tick "Background graphics".</span>
      </div>

      <div className="max-w-[210mm] mx-auto print:max-w-none">
        {/* ═══ COVER PAGE ═══ */}
        <div className="bg-white p-8 mb-4 print:mb-0 print:break-after-page shadow-md print:shadow-none relative overflow-hidden" style={{ minHeight: '290mm', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as React.CSSProperties}>
          {/* Frame: navy outer rule, gold inner rule, corner ornaments */}
          <div className="absolute inset-3 border-[3px] border-[#0B2E6B] rounded-[6px] pointer-events-none" />
          <div className="absolute inset-[18px] border border-[#C8A24A] rounded-[3px] pointer-events-none" />
          {[['top-[10px] left-[10px]', ''], ['top-[10px] right-[10px]', 'scale-x-[-1]'], ['bottom-[10px] left-[10px]', 'scale-y-[-1]'], ['bottom-[10px] right-[10px]', 'scale-[-1]']].map(([pos, flip]) => (
            <svg key={pos} className={`absolute ${pos} ${flip} w-12 h-12 pointer-events-none`} viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <path d="M4 44V14C4 8.5 8.5 4 14 4h30" stroke="#C8A24A" strokeWidth="2.5" />
              <path d="M11 44V19c0-4.4 3.6-8 8-8h25" stroke="#0B2E6B" strokeWidth="1.2" />
              <circle cx="14" cy="14" r="3.2" fill="#C8A24A" />
            </svg>
          ))}
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#0B2E6B]/[0.035] pointer-events-none" />
          <div className="absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-[#C8A24A]/[0.06] pointer-events-none" />

          {/* Bilingual header */}
          <div className="relative flex items-start justify-between px-8 pt-8">
            <div className="text-center flex-1 text-[10px] uppercase tracking-wide leading-relaxed text-[#0B2E6B]">
              <p className="font-bold">REPUBLIC OF CAMEROON</p>
              <p className="italic text-slate-600">Peace – Work – Fatherland</p>
              <p className="text-[#C8A24A] tracking-[0.3em]">★ ★ ★</p>
              <p className="font-bold">MINISTRY OF BASIC EDUCATION</p>
              <p className="text-[#C8A24A] tracking-[0.3em]">★ ★ ★</p>
              <p className="font-bold">INSPECTORATE GENERAL OF EDUCATION</p>
            </div>
            <div className="mx-6 shrink-0">
              <div className="w-[92px] h-[92px] rounded-full p-[3px] bg-gradient-to-br from-[#E4C77A] via-[#C8A24A] to-[#9C7A2A] shadow-[0_6px_16px_rgba(11,46,107,0.18)]">
                <div className="w-full h-full rounded-full bg-white p-[3px]">
                  {school.logo ? <img src={school.logo} alt="" className="w-full h-full rounded-full object-contain" /> : (
                    <div className="w-full h-full rounded-full bg-[#0B2E6B] flex items-center justify-center text-white text-2xl font-bold tracking-wide">
                      {String(school.name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="text-center flex-1 text-[10px] uppercase tracking-wide leading-relaxed text-[#0B2E6B]">
              <p className="font-bold">REPUBLIQUE DU CAMEROUN</p>
              <p className="italic text-slate-600">Paix – Travail – Patrie</p>
              <p className="text-[#C8A24A] tracking-[0.3em]">★ ★ ★</p>
              <p className="font-bold">MINISTERE DE L'EDUCATION DE BASE</p>
              <p className="text-[#C8A24A] tracking-[0.3em]">★ ★ ★</p>
              <p className="font-bold">INSPECTION GENERALE DES ENSEIGNEMENTS</p>
            </div>
          </div>

          {/* School name */}
          <div className="relative mt-9 text-center px-12">
            <h1 className="text-[30px] leading-tight font-bold text-[#0B2E6B] tracking-wide uppercase">{school.name}</h1>
            <div className="flex items-center justify-center gap-3 mt-3" aria-hidden="true">
              <span className="h-px w-28 bg-gradient-to-r from-transparent to-[#C8A24A]" />
              <span className="w-2 h-2 rotate-45 bg-[#C8A24A]" />
              <span className="h-px w-28 bg-gradient-to-l from-transparent to-[#C8A24A]" />
            </div>
          </div>

          {/* Title band */}
          <div className="relative mx-10 mt-8 rounded-[14px] bg-gradient-to-br from-[#0B2E6B] via-[#0F3F8F] to-[#0B2E6B] py-7 px-8 text-center shadow-[0_10px_24px_rgba(11,46,107,0.22)]">
            <div className="absolute inset-[5px] rounded-[10px] border border-[#C8A24A]/70 pointer-events-none" />
            <h2 className="text-[26px] leading-snug font-bold tracking-[0.12em] text-white uppercase">
              {L.title[0]}<br /><span className="text-[#E9CF8B]">{L.title[1]}</span>
            </h2>
          </div>
          <div className="relative text-center mt-4">
            <span className="inline-block border border-[#C8A24A] text-[#0B2E6B] bg-[#FBF6E6] text-[10px] px-6 py-1.5 rounded-full uppercase font-semibold tracking-[0.14em]">
              {L.conformity}
            </span>
          </div>

          {/* Pupil details + photo */}
          <div className="relative mt-9 mx-10 flex gap-6 items-stretch">
            <div className="flex-1 rounded-[12px] border border-[#0B2E6B]/25 overflow-hidden">
              <div className="h-2 bg-gradient-to-r from-[#0B2E6B] via-[#C8A24A] to-[#0B2E6B]" />
              <div className="px-6 py-5 space-y-3.5 text-sm bg-[#F7FAFF]">
                {[
                  [L.pupil, student.name],
                  [L.birth, [student.dateOfBirth, student.placeOfBirth].filter(Boolean).join(', ')],
                  [L.school, school.name],
                  [L.subdivision, school.subdivision],
                  [L.division, school.division],
                  [L.region, school.region],
                  [L.health, student.healthStatus],
                ].map(([label, val]) => (
                  <div key={label as string} className="flex items-baseline gap-2">
                    <span className="font-semibold text-[11px] uppercase tracking-wide shrink-0 w-44 text-[#0B2E6B]">{label}</span>
                    <span className="flex-1 border-b border-dotted border-[#0B2E6B]/40 pb-0.5 min-h-[1.3em] font-semibold text-slate-900">{val || ''}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="shrink-0 self-start">
              <div className="w-[112px] h-[140px] rounded-[10px] p-[3px] bg-gradient-to-br from-[#E4C77A] to-[#9C7A2A]">
                <div className="w-full h-full rounded-[8px] bg-white border border-[#0B2E6B]/20 overflow-hidden flex items-center justify-center text-[10px] uppercase tracking-widest text-slate-400">
                  {student.photo ? <img src={student.photo} alt="" className="w-full h-full object-cover" /> : L.photo}
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="absolute left-[19px] right-[19px] bottom-[19px] bg-[#0B2E6B] text-white text-center text-[11px] tracking-wide py-2.5 rounded-b-[2px]">
            {[school.address, school.phone, school.email].filter(Boolean).join('   ·   ')}
          </div>
        </div>

        {/* ═══ GRADING NOTES PAGE ═══ */}
        <div className="bg-white p-8 mb-4 print:mb-0 print:break-after-page shadow-md print:shadow-none" style={{ minHeight: '290mm' }}>
          <div className="border-l-4 border-[#C8A24A] pl-6 py-5 bg-[#F7FAFF] rounded-r-[12px]">
            <h3 className="text-xl font-bold mb-6 text-[#0B2E6B] uppercase tracking-wide">{L.noteTitle}</h3>
            <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <p>{L.note1}</p>
              <p>{L.note2}</p>
              <p className="font-bold mt-4">{L.scale}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                {L.bands.map(([g, range, label]) => (
                  <li key={g}>'<strong>{g}</strong>' — {range}: <strong>{label}</strong></li>
                ))}
              </ul>
              <p className="mt-4"><strong>{L.abbr[0]}:</strong> {L.abbr[1]} &nbsp;&nbsp;&nbsp; <strong>{L.abbr[2]}:</strong> {L.abbr[3]}</p>
              <p className="mt-4 font-semibold">{L.nb}</p>
            </div>
          </div>
        </div>

        {/* ═══ MARKS TABLE PAGE ═══ */}
        <div className="bg-white p-3 mb-4 print:mb-0 shadow-md print:shadow-none" style={{ minHeight: '290mm' }}>
          {/* Header bar */}
          <div className="bg-gradient-to-r from-[#0B2E6B] to-[#1463C7] text-white text-xs rounded-t-[10px] flex items-center justify-between px-4 py-2">
            <div className="flex items-center gap-2">
              {school.logo && <img src={school.logo} alt="" className="w-5 h-5 rounded-full" />}
              <span className="font-semibold">{school.name}</span>
            </div>
            <span className="font-semibold">{student.name}</span>
          </div>
          <div className="flex items-center gap-6 text-[10px] font-medium bg-[#F7FAFF] px-4 py-1.5 border-x border-[#0B2E6B]/30">
            <span><strong>{L.level} {student.level}</strong></span>
            <span>{L.cls}: <strong>{student.className}</strong></span>
            <span>{L.year}: <strong>{student.schoolYear}</strong></span>
            <span>{L.teacher}: <strong>{student.classTeacher || '_________'}</strong></span>
          </div>

          {/* Competence tables */}
          {rc.map((comp) => (
            <div key={comp.number} className="mb-1">
              <div className="bg-[#0B2E6B] text-[#E9CF8B] text-[9px] font-bold text-center py-1 uppercase tracking-wider">
                {L.competence} {comp.number}: {comp.title} ({comp.totalMarks} {L.marks})
              </div>
              {comp.subjects.map((subj) => (
                <table key={subj.code} className="w-full text-[8px] border-collapse border border-[#0B2E6B]/50">
                  <thead>
                    <tr className="bg-[#EEF4FF]">
                      <th rowSpan={3} className={`${thCls} text-left w-24 align-top`}>
                        <div className="font-bold">{L.competences}<br />{subj.code}</div>
                      </th>
                      <th className={`${thCls} text-left w-28`}>{L.term}</th>
                      <th colSpan={4} className={`${thCls} bg-blue-50`}>{L.terms[0]}</th>
                      <th colSpan={4} className={`${thCls} bg-green-50`}>{L.terms[1]}</th>
                      <th colSpan={3} className={`${thCls} bg-amber-50`}>{L.terms[2]}</th>
                      <th rowSpan={2} className={`${thCls} w-8`}>{L.annualTotal[0]}<br />{L.annualTotal[1]}</th>
                      <th colSpan={4} className={thCls}>{L.annualAppreciation}</th>
                    </tr>
                    <tr className="bg-[#EEF4FF]">
                      <th className={`${thCls} text-left`}>{L.month}</th>
                      {['1','2','3','T'].map(m => <th key={`f${m}`} className={`${thCls} w-5`}>{m}</th>)}
                      {['4','5','6','T'].map(m => <th key={`s${m}`} className={`${thCls} w-5`}>{m}</th>)}
                      {['7','8','T'].map(m => <th key={`t${m}`} className={`${thCls} w-5`}>{m}</th>)}
                      {['C','B','A','A+'].map(g => <th key={g} className={`${thCls} w-5`}>{g}</th>)}
                    </tr>
                    <tr className="bg-[#EEF4FF]">
                      <th className={`${thCls} text-left`}>{L.evalTypes}</th>
                      {Array(11).fill(0).map((_, i) => <th key={i} className={`${thCls} text-slate-400`}>{L.mk}</th>)}
                      {L.appr.map(a => <th key={a} className={`${thCls} text-[7px]`}>{a}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td rowSpan={subj.evaluationTypes.length + 2} className={`${tdCls} align-top text-center`}>
                      <div className="font-semibold text-[8px]">{subj.name}</div>
                      <div className="text-slate-400 text-[7px]">({subj.totalMarks} {L.marksLower})</div>
                    </td></tr>
                    {subj.evaluationTypes.map((et, idx) => (
                      <tr key={idx}>
                        <td className={`${tdCls} text-left text-[7px]`}>{et}</td>
                        {Array(15).fill(0).map((_, i) => <td key={i} className={tdCls}></td>)}
                      </tr>
                    ))}
                    <tr className="bg-[#EEF4FF] font-bold text-[#0B2E6B]">
                      <td className={`${tdCls} text-left`}>{L.total}</td>
                      {Array(15).fill(0).map((_, i) => <td key={i} className={tdCls}></td>)}
                    </tr>
                    <tr className="bg-[#EEF4FF]">
                      <td colSpan={2} className={`${tdCls} text-left font-bold`}>{L.appreciation}</td>
                      {Array(14).fill(0).map((_, i) => <td key={i} className={tdCls}></td>)}
                    </tr>
                  </tbody>
                </table>
              ))}
            </div>
          ))}

          {/* Grand total */}
          <table className="w-full text-[8px] border-collapse border border-[#0B2E6B]/50 mt-1">
            <tbody>
              <tr className="bg-[#FBF6E6] font-bold text-[#0B2E6B]">
                <td className={`${tdCls} w-52 text-left`}>{L.grandTotal} / {totalMax}</td>
                {Array(15).fill(0).map((_, i) => <td key={i} className={tdCls}></td>)}
              </tr>
              <tr className="bg-[#FBF6E6]">
                <td colSpan={2} className={`${tdCls} text-left font-bold`}>{L.generalAppreciation}</td>
                {Array(14).fill(0).map((_, i) => <td key={i} className={tdCls}></td>)}
              </tr>
            </tbody>
          </table>

          {/* Signatures */}
          <div className="mt-10 grid grid-cols-3 gap-4 text-xs px-4">
            {L.signatures.map(role => (
              <div key={role} className="text-center">
                <p className="font-semibold mb-10">{role}</p>
                <div className="border-t border-slate-400 pt-1">{L.sign}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CameroonReportCard;
