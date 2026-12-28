import { saasContext, saasApi } from '../saas/client/context';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'motion/react';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import {
  Building2, User, Lock, Upload, ArrowRight, CheckCircle2, MapPin, Phone, Mail, Globe, Award,
  ArrowLeft, Trash2, Eye, EyeOff,
} from 'lucide-react';
import { LocationSelect } from '../components/LocationSelect';
import { slugifyLocationId } from '../utils/locationUtils';
import { StaffDesignationItem, StaffMember, InstitutionType, InstitutionSubtype, AcademicWingId } from '../types';
import { compressImageBase64 } from '../utils/imageUtils';
import { validatePassword, MIN_PASSWORD_LENGTH } from '../security/passwordPolicy';
import { EstablishmentDatePicker } from '../components/common/EstablishmentDatePicker';
import { SearchableSelect } from '../components/common/SearchableSelect';
import { DatabaseProvider } from '../db/DatabaseProvider';
import { syncClassesToDexie, syncCurriculumsToDexie, syncMasterSubjectsToDexie, syncCurriculumMappingsToDexie } from '../db/database';
import { APP_VERSION } from '../constants/version';
import { EWebCityEduOnboardingShell } from '../components/ui/biddalok-onboarding-shell';
import { Button, Input, cn } from '../components/ui/biddalok-signin-card';
import { OnboardingBackupRestoreModal } from '../components/system/OnboardingBackupRestoreModal';
import { EDUCATION_LEVEL_LABELS, getInstitutionProfile, getInstitutionTypeCatalog, validateInstitutionIdentifiers } from '../constants/institutionProfiles';
import { COUNTRY_PROFILE_LIST, CountryProfileId, getCountryProfile, isCountryProfileId, setActiveCountryProfileId, getActiveCountryProfileId } from '../constants/countryProfiles';
import { ACADEMIC_WING_LABELS, getDesignationMaster } from '../data/educationPolicyMaster';
import {
  resolveEligibleCurriculumSubjectsForProfile,
  resolveEligibleDesignationsForProfile,
  resolveEligibleHeadDesignations,
  resolveEffectiveLevels,
} from '../services/masterActivationService';

const sanitizePhone = (val: string): string => (val || '').replace(/[^0-9+\-\s]/g, '').slice(0, 18);
const sanitizeEmailOrUrl = (val: string): string => (val || '').replace(/\s/g, '');
const sanitizeUsername = (val: string): string => (val || '').replace(/\s/g, '').replace(/[^a-zA-Z0-9._\-]/g, '');
const sanitizeStaffNo = (val: string): string => (val || '').replace(/\s/g, '').replace(/[^a-zA-Z0-9\-_/]/g, '').toUpperCase();

export default function OnboardingWizard() {
  const persistedOnboardingStep = useAuthStore((state) => state.onboardingStep);
  const [step, setStep] = useState(() => Math.min(4, Math.max(1, Number(persistedOnboardingStep || 1))));
  const [showPassword, setShowPassword] = useState(false);
  const [isCtaHovered, setIsCtaHovered] = useState(false);
  const [isBackupRestoreOpen, setIsBackupRestoreOpen] = useState(false);
  const {
    updateInstitution, applyInstitutionProfile, applyCountryProfile, institution, whiteLabel, language, setLanguage,
    learnedLocations, learnLocation, addStaffMember, updateStaffMember,
  } = useAppStore();
  const setOnboarded = useAuthStore((state) => state.setOnboarded);
  const setOnboardingProgress = useAuthStore((state) => state.setOnboardingProgress);

  const scrollToTop = () => {
    const container = document.getElementById('onboarding-scroll-container');
    if (container) container.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ---------------- Step 1: country system, type & ownership ---------------- */
  const saasHint = saasContext.signupHint;
  const saasUsername = saasContext.user?.username || '';
  const [countryId, setCountryId] = useState<CountryProfileId>(() =>
    isCountryProfileId(institution?.countryProfileId)
      ? institution!.countryProfileId!
      : isCountryProfileId(saasHint?.countryProfileId)
      ? (saasHint!.countryProfileId as CountryProfileId)
      : getActiveCountryProfileId()
  );
  const country = getCountryProfile(countryId);
  const [instType, setInstType] = useState<InstitutionType>(institution?.institutionType || 'school_and_college');
  const [instSubtype, setInstSubtype] = useState<InstitutionSubtype>(institution?.institutionSubtype || 'private');
  const activeProfile = useMemo(() => getInstitutionProfile(instType, instSubtype, countryId), [instType, instSubtype, countryId]);
  const typeCatalog = useMemo(() => getInstitutionTypeCatalog(countryId), [countryId]);

  const [selectedWings, setSelectedWings] = useState<AcademicWingId[]>(() =>
    institution?.academicWings && institution.academicWings.length > 0 ? institution.academicWings : activeProfile.defaultWings || []
  );

  const designationMaster = useMemo(() => getDesignationMaster(countryId), [countryId]);
  const eligibleHeadDesignations: StaffDesignationItem[] = useMemo(
    () => resolveEligibleHeadDesignations(instType, instSubtype, selectedWings, designationMaster),
    [instType, instSubtype, selectedWings, designationMaster]
  );
  const previewEligibleDesignations = useMemo(
    () => resolveEligibleDesignationsForProfile(activeProfile, selectedWings, designationMaster),
    [activeProfile, selectedWings, designationMaster]
  );
  const masterSubjects = useAppStore((state) => state.masterSubjects);
  const previewEligibleSubjects = useMemo(
    () => resolveEligibleCurriculumSubjectsForProfile(activeProfile, selectedWings, masterSubjects || []).filter((s) => s.id.startsWith(`sub_${countryId.toLowerCase()}_`) || s.isCustom),
    [activeProfile, selectedWings, masterSubjects, countryId]
  );
  const effectiveEducationLevels = useMemo(() => resolveEffectiveLevels(activeProfile, selectedWings), [activeProfile, selectedWings]);

  /* ---------------- Step 2: identity ---------------- */
  const [instName, setInstName] = useState(institution?.name || saasHint?.schoolName || '');
  const [instRegistrationNo, setInstRegistrationNo] = useState(institution?.registrationNo || '');
  const [instBoard, setInstBoard] = useState(institution?.board || activeProfile.defaultBoard);
  const [instEstablished, setInstEstablished] = useState(institution?.established || '');
  const [instLogo, setInstLogo] = useState(institution?.logoUrl || '');

  /* ---------------- Step 3: head of school ---------------- */
  const [headmasterName, setHeadmasterName] = useState(institution?.headmasterName || '');
  const [headmasterPdsId, setHeadmasterPdsId] = useState(institution?.headmasterPdsId || '');
  const [headmasterDesignationId, setHeadmasterDesignationId] = useState(institution?.headmasterDesignationId || activeProfile.headDesignation.id);
  const [headmasterTitle, setHeadmasterTitle] = useState(institution?.headmasterTitle || activeProfile.headDesignation.nameEn);
  const [headmasterSignature, setHeadmasterSignature] = useState(institution?.headmasterSignature || '');

  const syncProfileDefaults = (nextCountry: CountryProfileId, nextType: InstitutionType, nextSubtype: InstitutionSubtype) => {
    const nextProf = getInstitutionProfile(nextType, nextSubtype, nextCountry);
    const nextWings = nextProf.defaultWings || [];
    setSelectedWings(nextWings);
    setInstBoard(nextProf.defaultBoard);
    const heads = resolveEligibleHeadDesignations(nextType, nextSubtype, nextWings, getDesignationMaster(nextCountry));
    const primary = heads.find((h) => h.id === nextProf.headDesignation.id) || heads[0];
    setHeadmasterDesignationId(primary?.id || nextProf.headDesignation.id);
    setHeadmasterTitle(primary?.name || nextProf.headDesignation.nameEn);
  };

  const handleSelectCountry = (next: CountryProfileId) => {
    setCountryId(next);
    setActiveCountryProfileId(next);
    const types = getInstitutionTypeCatalog(next);
    const nextType = types.some((t) => t.type === instType) ? instType : types[0].type;
    setInstType(nextType);
    syncProfileDefaults(next, nextType, instSubtype);
    setInstRegion('');
    setInstDistrict('');
    setInstDistrictId('');
    setInstSubdivision('');
    setInstSubdivisionId('');
  };

  const handleSelectInstitutionType = (nextType: InstitutionType) => {
    setInstType(nextType);
    syncProfileDefaults(countryId, nextType, instSubtype);
  };

  const handleSelectInstitutionSubtype = (nextSubtype: InstitutionSubtype) => {
    setInstSubtype(nextSubtype);
    syncProfileDefaults(countryId, instType, nextSubtype);
  };

  const toggleOptionalWing = (wing: AcademicWingId) => {
    setSelectedWings((prev) => (prev.includes(wing) ? prev.filter((w) => w !== wing) : [...prev, wing]));
  };

  const handleHeadDesignationSelectById = (designationId: string) => {
    const match = eligibleHeadDesignations.find((d) => d.id === designationId);
    if (match) {
      setHeadmasterDesignationId(match.id);
      setHeadmasterTitle(match.name);
    }
  };

  /* ---------------- Address (country-labelled hierarchy) ---------------- */
  const [instRegion, setInstRegion] = useState(institution?.division || '');
  const [instDistrict, setInstDistrict] = useState(institution?.district || institution?.defaultDistrict || '');
  const [instDistrictId, setInstDistrictId] = useState('');
  const [instSubdivision, setInstSubdivision] = useState(institution?.subdivision || institution?.defaultSubdivision || '');
  const [instSubdivisionId, setInstSubdivisionId] = useState('');
  const [instLocality, setInstLocality] = useState(institution?.locality || institution?.defaultLocality || '');
  const [instPostOffice, setInstPostOffice] = useState(institution?.postOffice || '');
  const [instHouseNo, setInstHouseNo] = useState(institution?.houseNo || '');
  const [instQuarter, setInstQuarter] = useState(institution?.quarter || '');

  const regionId = useMemo(() => {
    const slug = instRegion.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return instRegion ? `reg_${country.countryCode.toLowerCase()}_${slug}` : '';
  }, [instRegion, country.countryCode]);

  const level2Options = useMemo(
    () => (learnedLocations || []).filter((l) => Boolean(regionId) && l.parentId === regionId),
    [learnedLocations, regionId]
  );
  const level3Options = useMemo(
    () => (learnedLocations || []).filter((l) => instDistrictId && l.parentId === instDistrictId),
    [learnedLocations, instDistrictId]
  );

  useEffect(() => {
    if (instDistrict && !instDistrictId) {
      const match = (learnedLocations || []).find((l) => l.type === 'district' && (l.name === instDistrict || l.id === instDistrict));
      if (match) setInstDistrictId(match.id);
    }
    if (instSubdivision && !instSubdivisionId) {
      const match = (learnedLocations || []).find((l) => l.type === 'subdivision' && (l.name === instSubdivision || l.id === instSubdivision));
      if (match) setInstSubdivisionId(match.id);
    }
  }, [learnedLocations, instDistrict, instDistrictId, instSubdivision, instSubdivisionId]);

  const addLocation = (type: 'district' | 'subdivision', parentId: string, name: string) => {
    const existingIds = (learnedLocations || []).map((l) => l.id);
    const newId = slugifyLocationId(type === 'district' ? 'dist_' : 'sub_', name, existingIds);
    learnLocation({ id: newId, name, nameBn: name, parentId, type });
    return newId;
  };

  const computedAddress = useMemo(() => {
    const parts: string[] = [];
    if (instHouseNo.trim()) parts.push(instHouseNo.trim());
    if (instQuarter.trim()) parts.push(instQuarter.trim());
    if (instLocality.trim()) parts.push(instLocality.trim());
    if (instSubdivision.trim()) parts.push(instSubdivision.trim());
    if (instDistrict.trim()) parts.push(instDistrict.trim());
    if (instRegion.trim()) parts.push(`${instRegion.trim()} ${country.adminLevels.level1}`);
    if (instPostOffice.trim()) parts.push(instPostOffice.trim());
    parts.push(country.countryName);
    return parts.join(', ');
  }, [instHouseNo, instQuarter, instLocality, instSubdivision, instDistrict, instRegion, instPostOffice, country]);

  /* ---------------- Contacts & admin ---------------- */
  const [mobile, setMobile] = useState(institution?.mobile || saasHint?.phone || '');
  const [email, setEmail] = useState(institution?.email || saasHint?.email || '');
  const [website, setWebsite] = useState(institution?.website || '');
  const [examCenter, setExamCenter] = useState(institution?.examCenter || '');

  const [isUsernameCustomized, setIsUsernameCustomized] = useState(false);
  const [username, setUsername] = useState(() => saasUsername || (institution?.registrationNo?.trim() ? sanitizeUsername(institution.registrationNo.trim()) : 'admin'));
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (saasUsername) { setUsername(saasUsername); return; }
    if (!isUsernameCustomized) setUsername(instRegistrationNo.trim() ? sanitizeUsername(instRegistrationNo.trim()) || 'admin' : 'admin');
  }, [step, instRegistrationNo, isUsernameCustomized]);

  const saveHeadmasterToStaff = useCallback((): string => {
    const hmName = headmasterName.trim();
    if (!hmName) return '';
    const staffNo = headmasterPdsId.trim();
    const currentStaff = useAppStore.getState().staff || [];
    const customStaffId = staffNo || 'STAFF-001';
    const existing = currentStaff.find(
      (s) =>
        (institution?.headmasterStaffId && s.id === institution.headmasterStaffId) ||
        (staffNo && (s.pdsId === staffNo || s.customStaffId === staffNo)) ||
        s.role === 'headmaster'
    );
    const finalTitle = headmasterTitle.trim() || activeProfile.headDesignation.nameEn;
    const finalDesigId = headmasterDesignationId || activeProfile.headDesignation.id;
    const addressFields = {
      division: instRegion.trim() || undefined,
      district: instDistrict.trim() || undefined,
      subdivision: instSubdivision.trim() || undefined,
      locality: instLocality.trim() || undefined,
      postOffice: instPostOffice.trim() || undefined,
      houseNo: instHouseNo.trim() || undefined,
      quarter: instQuarter.trim() || undefined,
    };
    if (existing) {
      updateStaffMember(existing.id, {
        name: hmName, nameBn: hmName, pdsId: staffNo || existing.pdsId,
        customStaffId: staffNo || existing.customStaffId || customStaffId,
        designation: finalTitle, designationBn: finalTitle, designationId: finalDesigId,
        role: 'headmaster', staffType: 'teaching', signaturePhoto: headmasterSignature || existing.signaturePhoto,
        status: 'active', mobile: mobile.trim() || existing.mobile, email: email.trim() || existing.email,
        ...addressFields,
      });
      return existing.id;
    }
    const newId = `staff_head_${Date.now()}`;
    const newMember: StaffMember = {
      id: newId, customStaffId, pdsId: staffNo || undefined, staffType: 'teaching', name: hmName, nameBn: hmName,
      role: 'headmaster', designation: finalTitle, designationBn: finalTitle, designationId: finalDesigId,
      department: 'Administration', signaturePhoto: headmasterSignature || undefined, mobile: mobile.trim() || undefined,
      email: email.trim() || undefined, status: 'active', joiningDate: new Date().toISOString().split('T')[0],
      ...addressFields,
    };
    addStaffMember(newMember);
    return newId;
  }, [
    headmasterName, headmasterPdsId, headmasterTitle, headmasterDesignationId, headmasterSignature, institution?.headmasterStaffId,
    updateStaffMember, addStaffMember, mobile, email, instRegion, instDistrict, instSubdivision, instLocality, instPostOffice,
    instHouseNo, instQuarter, activeProfile,
  ]);

  const readImage = async (file: File, docType: string, maxW: number, maxH: number, setter: (v: string) => void, keepPng = false) => {
    try {
      const uploadData = new FormData();
      uploadData.append('type', 'institution');
      uploadData.append('docType', docType);
      uploadData.append('file', file);
      const response = await fetch('/api/upload-document', { method: 'POST', body: uploadData });
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.filepath) {
          setter(result.filepath);
          return;
        }
      }
    } catch (err) {
      console.warn('Upload API unavailable, storing image locally', err);
    }
    const isPngOrSvg = /png|svg/i.test(file.type) || /\.(png|svg)$/i.test(file.name);
    if (keepPng && isPngOrSvg && file.size < 3 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onloadend = () => setter(reader.result as string);
      reader.readAsDataURL(file);
      return;
    }
    try {
      setter(await compressImageBase64(file, maxW, maxH, 0.9));
    } catch {
      const reader = new FileReader();
      reader.onloadend = () => setter(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readImage(file, 'InstitutionLogo', 400, 400, setInstLogo, true);
  };
  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readImage(file, 'HeadmasterSignature', 300, 80, setHeadmasterSignature);
  };

  const buildInstitutionData = (staffId: string) => ({
    countryProfileId: countryId,
    institutionType: activeProfile.type,
    institutionSubtype: activeProfile.subtype,
    educationLevels: [...activeProfile.educationLevels],
    regulatoryAuthority: activeProfile.regulatoryAuthorityEn,
    board: instBoard || activeProfile.defaultBoard,
    name: instName.trim(),
    nameBn: instName.trim(),
    registrationNo: instRegistrationNo.trim(),
    established: instEstablished.trim(),
    establishedYear: instEstablished.trim().slice(0, 4),
    logoUrl: instLogo,
    headmasterName: headmasterName.trim(),
    headmasterNameBn: headmasterName.trim(),
    headmasterTitle: headmasterTitle.trim() || activeProfile.headDesignation.nameEn,
    headmasterTitleBn: headmasterTitle.trim() || activeProfile.headDesignation.nameEn,
    headmasterPdsId: headmasterPdsId.trim(),
    headmasterStaffId: staffId || institution?.headmasterStaffId || '',
    headmasterDesignationId: headmasterDesignationId || activeProfile.headDesignation.id,
    headmasterSignature: headmasterSignature || institution?.headmasterSignature || '',
    division: instRegion.trim(),
    district: instDistrict.trim(),
    subdivision: instSubdivision.trim(),
    locality: instLocality.trim(),
    postOffice: instPostOffice.trim(),
    houseNo: instHouseNo.trim(),
    quarter: instQuarter.trim(),
    defaultDivision: instRegion.trim(),
    defaultDistrict: instDistrict.trim(),
    defaultSubdivision: instSubdivision.trim(),
    defaultLocality: instLocality.trim(),
    defaultPostOffice: instPostOffice.trim(),
    address: computedAddress,
    addressBn: computedAddress,
    mobile: mobile.trim(),
    email: email.trim(),
    website: website.trim(),
    examCenter: examCenter.trim(),
  });

  const handleNextProfileStep = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    applyCountryProfile(countryId);
    applyInstitutionProfile(instType, instSubtype, { seedClassesIfEmpty: true, markConfirmed: true, wings: selectedWings, activateMasterData: true });
    setOnboardingProgress('IN_PROGRESS', 2).catch(() => {});
    setStep(2);
    scrollToTop();
  };

  const handleNextIdentityStep = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!instName.trim()) {
      setErrorMessage('Please enter the name of your school.');
      return;
    }
    const idCheck = validateInstitutionIdentifiers({ registrationNo: instRegistrationNo.trim() }, activeProfile);
    if (!idCheck.valid) {
      setErrorMessage(idCheck.errors[0]);
      return;
    }
    updateInstitution({
      countryProfileId: countryId,
      institutionType: activeProfile.type,
      institutionSubtype: activeProfile.subtype,
      educationLevels: [...activeProfile.educationLevels],
      regulatoryAuthority: activeProfile.regulatoryAuthorityEn,
      board: instBoard || activeProfile.defaultBoard,
      name: instName.trim(),
      nameBn: instName.trim(),
      registrationNo: instRegistrationNo.trim(),
      established: instEstablished.trim(),
      establishedYear: instEstablished.trim().slice(0, 4),
      logoUrl: instLogo,
    });
    setOnboardingProgress('IN_PROGRESS', 3).catch(() => {});
    setStep(3);
    scrollToTop();
  };

  const handleNextContactStep = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const staffId = saveHeadmasterToStaff();
    updateInstitution(buildInstitutionData(staffId));
    setOnboardingProgress('IN_PROGRESS', 4).catch(() => {});
    setStep(4);
    scrollToTop();
  };

  const handleFinishOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const cleanUser = username.trim();
    const cleanPass = password.trim();
    if (!cleanUser || !cleanPass) {
      setErrorMessage('Username and password are required.');
      return;
    }
    const policyCheck = validatePassword(cleanPass);
    if (!saasUsername && !policyCheck.valid) {
      setErrorMessage(
        cleanPass.length < MIN_PASSWORD_LENGTH
          ? `For security, the password must be at least ${MIN_PASSWORD_LENGTH} characters long (a passphrase is recommended).`
          : policyCheck.reason || 'The password does not meet the security requirements.'
      );
      return;
    }
    try {
      setIsSubmitting(true);
      if (saasUsername) {
        try {
          await saasApi('/verify-password', { body: { password: cleanPass } });
        } catch (err: any) {
          setErrorMessage(err?.message || 'That password is not correct.');
          return;
        }
      }
      const staffId = saveHeadmasterToStaff();
      const instData = { ...buildInstitutionData(staffId), institutionProfileConfirmed: true, institutionProfileConfirmedAt: new Date().toISOString() };
      applyCountryProfile(countryId);
      applyInstitutionProfile(instType, instSubtype, { seedClassesIfEmpty: true, markConfirmed: true, wings: selectedWings, activateMasterData: true });
      updateInstitution(instData);
      const activated = useAppStore.getState();
      if (!activated.academicClasses?.length || !activated.curriculumMappings?.length) {
        throw new Error('Classes and subjects could not be set up.');
      }
      await Promise.all([
        syncClassesToDexie(activated.academicClasses),
        syncCurriculumsToDexie(activated.curriculums),
        syncMasterSubjectsToDexie(activated.masterSubjects),
        syncCurriculumMappingsToDexie(activated.curriculumMappings),
        DatabaseProvider.saveSettings('academicClasses', activated.academicClasses),
        DatabaseProvider.saveSettings('institution', { ...activated.institution, ...instData }),
      ]);
      await setOnboarded(cleanUser, cleanPass);
    } catch (err: unknown) {
      console.error('Onboarding submission failed:', err);
      const detail = err instanceof Error ? err.message : '';
      setErrorMessage(
        detail.includes('Password') || detail.includes('characters')
          ? `Security error: the password must be at least ${MIN_PASSWORD_LENGTH} characters.`
          : detail
          ? `Could not save the setup: ${detail}`
          : 'Could not save the setup.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewName = whiteLabel?.enabled && whiteLabel.appName ? whiteLabel.appName : instName.trim() || 'eWebCity Edu';
  const previewLogo = whiteLabel?.enabled && whiteLabel.appIcon ? whiteLabel.appIcon : instLogo || null;

  const stepsMeta = [
    { step: 1, title: 'Country & school type', description: 'Education system, level and ownership' },
    { step: 2, title: 'School identity', description: 'Name, registration, exam body & logo' },
    { step: 3, title: 'Head & address', description: 'Head of school, location & contacts' },
    { step: 4, title: saasUsername ? 'Confirm account' : 'Admin login', description: saasUsername ? 'Confirm your password to finish' : 'Admin username & secure password' },
  ];

  const stepSubtitle =
    step === 1
      ? 'Step 1: Choose your country education system and school type — classes, subjects, exams and grading are set up for you.'
      : step === 2
      ? `Step 2: ${activeProfile.typeLabelEn} (${activeProfile.subtypeLabelEn}) — school identity`
      : step === 3
      ? 'Step 3: Head of school, address and contact details'
      : 'Step 4: Create the administrator login';

  const fieldLabel = 'block text-xs font-semibold text-slate-700';
  const sectionTitle = (icon: React.ReactNode, text: string) => (
    <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
      {icon}
      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">{text}</h3>
    </div>
  );

  return (
    <EWebCityEduOnboardingShell
      step={step}
      steps={stepsMeta}
      heading="School setup"
      stepSubtitle={stepSubtitle}
      previewName={previewName}
      previewLogo={previewLogo}
      previewRegistrationNo={instRegistrationNo.trim()}
      previewEstablished={instEstablished.trim()}
      isWhiteLabel={Boolean(whiteLabel?.enabled)}
      appVersion={APP_VERSION}
      developerBrand="by eWebCity"
      language={language}
      onLanguageChange={setLanguage}
      errorMessage={errorMessage}
    >
      {step === 1 && (
        <form onSubmit={handleNextProfileStep} className="space-y-4">
          <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-slate-700">
              <strong className="text-indigo-900 block">Already have an encrypted backup?</strong>
              <span className="text-[11px] text-slate-500">Skip manual setup and restore your school directly from a backup file.</span>
            </div>
            <button
              type="button"
              onClick={() => setIsBackupRestoreOpen(true)}
              className="ewc-btn ewc-btn-primary ewc-btn-sm shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Restore Backup</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">
              1. Country education system <span className="text-indigo-600">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COUNTRY_PROFILE_LIST.map((c) => {
                const active = c.id === countryId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`onboarding-country-${c.id}`}
                    onClick={() => handleSelectCountry(c.id)}
                    className={cn(
                      'text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer',
                      active ? 'bg-indigo-50 border-indigo-500 ring-1 ring-indigo-500' : 'bg-white border-slate-200 hover:border-slate-300'
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-bold text-slate-800">
                      <span aria-hidden>{c.flag}</span>
                      {c.countryName}
                    </span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">{c.systemName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                2. School type <span className="text-indigo-600">*</span>
              </label>
              <SearchableSelect
                testId="onboarding-inst-type-select"
                ariaLabel="School type"
                value={instType}
                onChange={(val) => handleSelectInstitutionType(val as InstitutionType)}
                placeholder="Select school type..."
                searchPlaceholder="Search type..."
                emptyText="No matching type"
                options={typeCatalog.map((entry) => ({
                  value: entry.type,
                  label: entry.labelEn,
                  secondaryLabel: entry.shortDescEn,
                  searchText: `${entry.labelEn} ${entry.shortDescEn}`,
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                3. Ownership <span className="text-indigo-600">*</span>
              </label>
              <SearchableSelect
                testId="onboarding-inst-subtype-select"
                ariaLabel="Ownership"
                value={instSubtype}
                onChange={(val) => handleSelectInstitutionSubtype(val as InstitutionSubtype)}
                placeholder="Select ownership..."
                searchPlaceholder="Search..."
                emptyText="No match"
                options={(typeCatalog.find((t) => t.type === instType)?.subtypes || []).map((st) => ({
                  value: st.subtype,
                  label: st.labelEn,
                  searchText: st.labelEn,
                }))}
              />
            </div>
          </div>

          {activeProfile.optionalWings && activeProfile.optionalWings.length > 0 && (
            <div className="space-y-1.5">
              <label className={fieldLabel}>Additional sections (optional)</label>
              <div className="flex flex-wrap gap-2">
                {activeProfile.optionalWings.map((wing) => {
                  const checked = selectedWings.includes(wing);
                  return (
                    <button
                      key={wing}
                      type="button"
                      onClick={() => toggleOptionalWing(wing)}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5',
                        checked ? 'bg-indigo-50 border-indigo-500 text-indigo-800 font-semibold' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      )}
                    >
                      <CheckCircle2 className={cn('w-3.5 h-3.5', checked ? 'text-indigo-600' : 'text-slate-300')} />
                      <span>{ACADEMIC_WING_LABELS[wing].en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-800">{activeProfile.descriptionEn}</span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-bold">{activeProfile.headDesignation.nameEn}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80">
                <span className="text-slate-400 block">National exams</span>
                <strong className="text-slate-700">{activeProfile.moduleCapabilities.publicExams.join(', ') || 'School exams only'}</strong>
              </div>
              <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80">
                <span className="text-slate-400 block">Currency</span>
                <strong className="text-slate-700">{`${country.currency.name} (${country.currency.symbol})`}</strong>
              </div>
              <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80">
                <span className="text-slate-400 block">Ready to use</span>
                <strong className="text-indigo-700">{`${previewEligibleDesignations.length} posts · ${previewEligibleSubjects.length} subjects`}</strong>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {effectiveEducationLevels.map((lvl) => (
                <span key={lvl} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700">
                  {EDUCATION_LEVEL_LABELS[lvl].en}
                </span>
              ))}
              <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700">
                {`Academic year: ${country.academicYear.label}`}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Regulator: <strong className="text-slate-700">{activeProfile.regulatoryAuthorityEn}</strong>
            </p>
          </div>

          <div className="pt-1">
            <Button type="submit" className="w-full h-11">
              <span className="flex items-center justify-center gap-2">
                Next: School identity
                <ArrowRight className="w-4 h-4" />
              </span>
            </Button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleNextIdentityStep} className="space-y-4">
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <span className="font-semibold text-slate-700">
              {`${country.flag} ${country.countryName} — `}
              <strong className="text-indigo-700">{`${activeProfile.typeLabelEn} (${activeProfile.subtypeLabelEn})`}</strong>
            </span>
            <button type="button" onClick={() => { setStep(1); scrollToTop(); }} className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer">
              Change
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className={fieldLabel}>
                School name <span className="text-indigo-600">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Building2 className="h-4 w-4" />
                </div>
                <Input type="text" required placeholder={activeProfile.namePlaceholderEn} value={instName} onChange={(e) => setInstName(e.target.value)} className="pl-10 h-11" />
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className={fieldLabel}>Examination body / regulator</label>
              <select
                value={instBoard}
                onChange={(e) => setInstBoard(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              >
                {[...activeProfile.applicableBoards.map((b) => b.nameEn), activeProfile.regulatoryAuthorityEn]
                  .filter((v, i, a) => a.indexOf(v) === i)
                  .map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className={fieldLabel}>
                {activeProfile.identifiers.registration.labelEn}
                {activeProfile.identifiers.registration.required && <span className="text-indigo-600"> *</span>}
              </label>
              <Input
                type="text"
                required={activeProfile.identifiers.registration.required}
                placeholder={activeProfile.identifiers.registration.placeholder}
                value={instRegistrationNo}
                onChange={(e) => setInstRegistrationNo(e.target.value.slice(0, 40))}
                className="h-10.5 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className={fieldLabel}>Date established</label>
              <EstablishmentDatePicker value={instEstablished} onChange={setInstEstablished} language="en" />
            </div>

            <div className="space-y-1.5 sm:col-span-2 pt-1">
              <label className={fieldLabel}>School logo (optional)</label>
              <div className="flex items-center gap-4 rounded-xl bg-slate-50/80 border border-slate-200/80 p-3">
                {instLogo ? (
                  <div className="ewc-card relative w-14 h-14 p-1 shrink-0 flex items-center justify-center">
                    <img src={instLogo} alt="Logo" className="w-full h-full object-contain rounded-lg" />
                    <button type="button" onClick={() => setInstLogo('')} className="absolute -top-1.5 -right-1.5 bg-rose-100 text-rose-600 rounded-full p-1 hover:bg-rose-200 shadow-xs transition-colors cursor-pointer" aria-label="Remove logo">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 flex items-center justify-center bg-white shrink-0">
                    <Building2 className="w-5 h-5 text-slate-400" />
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <label className="inline-flex items-center justify-center px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 hover:border-indigo-300 cursor-pointer transition-colors w-fit shadow-2xs">
                    <Upload className="w-3.5 h-3.5 mr-2 text-indigo-600" />
                    Choose logo image
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  </label>
                  <span className="text-[11px] text-slate-500">PNG or SVG with a transparent background works best</span>
                </div>
              </div>
            </div>
          </div>

          <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.985 }} onHoverStart={() => setIsCtaHovered(true)} onHoverEnd={() => setIsCtaHovered(false)} className="pt-2">
            <Button type="submit" className={cn('w-full h-11 relative overflow-hidden', isCtaHovered ? 'shadow-lg shadow-indigo-500/25' : '')}>
              <span className="relative z-10 flex items-center justify-center gap-2">
                Next: Head of school & address
                <ArrowRight className="w-4 h-4" />
              </span>
            </Button>
          </motion.div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleNextContactStep} className="space-y-6">
          <div className="space-y-4">
            {sectionTitle(<User className="w-4 h-4 text-indigo-600" />, 'Head of school')}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={fieldLabel}>Full name</label>
                <Input type="text" placeholder="e.g. Mrs. Grace Ndi" value={headmasterName} onChange={(e) => setHeadmasterName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label className={fieldLabel}>{`${country.identity.teacherRegistration} / staff no.`}</label>
                <Input type="text" placeholder="Optional" value={headmasterPdsId} onChange={(e) => setHeadmasterPdsId(sanitizeStaffNo(e.target.value))} className="font-mono" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className={fieldLabel}>Title</label>
                <select
                  value={headmasterDesignationId}
                  onChange={(e) => handleHeadDesignationSelectById(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                >
                  {eligibleHeadDesignations.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className={fieldLabel}>Signature (optional, 300 × 80 px)</label>
                <div className="flex items-center gap-3 rounded-xl bg-slate-50/80 border border-slate-200/80 p-3">
                  {headmasterSignature ? (
                    <div className="relative h-12 w-40 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center">
                      <img src={headmasterSignature} alt="Signature" className="max-h-full max-w-full object-contain" />
                      <button type="button" onClick={() => setHeadmasterSignature('')} className="absolute -top-1.5 -right-1.5 bg-rose-100 text-rose-600 rounded-full p-1 hover:bg-rose-200 cursor-pointer" aria-label="Remove signature">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="h-12 w-40 rounded-lg border border-dashed border-slate-300 bg-white" />
                  )}
                  <label className="inline-flex items-center px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 mr-2 text-indigo-600" />
                    Upload signature
                    <input type="file" accept="image/*" className="hidden" onChange={handleSignatureUpload} />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-5 border-t border-slate-100">
            {sectionTitle(<MapPin className="w-4 h-4 text-teal-600" />, `School address — ${country.countryName}`)}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={cn(fieldLabel, 'mb-1.5')}>
                  {country.adminLevels.level1} <span className="text-indigo-600">*</span>
                </label>
                <select
                  required
                  value={instRegion}
                  onChange={(e) => { setInstRegion(e.target.value); setInstDistrict(''); setInstDistrictId(''); setInstSubdivision(''); setInstSubdivisionId(''); }}
                  className="ewc-input w-full"
                >
                  <option value="">{`Select ${country.adminLevels.level1.toLowerCase()}...`}</option>
                  {country.regions.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={cn(fieldLabel, 'mb-1.5')}>{country.adminLevels.level2}</label>
                <LocationSelect
                  language="en"
                  placeholder={`Select or add ${country.adminLevels.level2.toLowerCase()}...`}
                  options={level2Options}
                  value={instDistrictId}
                  currentTextValue={instDistrict}
                  disabled={!instRegion}
                  onChange={(val, chosen) => {
                    const loc = (learnedLocations || []).find((l) => l.id === val);
                    setInstDistrictId(val);
                    setInstDistrict(chosen || loc?.name || val);
                    setInstSubdivision('');
                    setInstSubdivisionId('');
                  }}
                  onAdd={(name) => {
                    const id = addLocation('district', regionId, name);
                    setInstDistrictId(id);
                    setInstDistrict(name);
                  }}
                />
              </div>
              <div>
                <label className={cn(fieldLabel, 'mb-1.5')}>{country.adminLevels.level3}</label>
                <LocationSelect
                  language="en"
                  placeholder={`Select or add ${country.adminLevels.level3.toLowerCase()}...`}
                  options={level3Options}
                  value={instSubdivisionId}
                  currentTextValue={instSubdivision}
                  disabled={!instDistrictId}
                  onChange={(val, chosen) => {
                    const loc = (learnedLocations || []).find((l) => l.id === val);
                    setInstSubdivisionId(val);
                    setInstSubdivision(chosen || loc?.name || val);
                  }}
                  onAdd={(name) => {
                    const id = addLocation('subdivision', instDistrictId, name);
                    setInstSubdivisionId(id);
                    setInstSubdivision(name);
                  }}
                />
              </div>
              <div>
                <label className={cn(fieldLabel, 'mb-1.5')}>{country.adminLevels.locality}</label>
                <Input type="text" placeholder="e.g. Molyko" value={instLocality} onChange={(e) => setInstLocality(e.target.value)} />
              </div>
              <div>
                <label className={cn(fieldLabel, 'mb-1.5')}>Street / quarter</label>
                <Input type="text" placeholder="e.g. Hospital Road" value={instQuarter} onChange={(e) => setInstQuarter(e.target.value)} />
              </div>
              <div>
                <label className={cn(fieldLabel, 'mb-1.5')}>P.O. Box</label>
                <Input type="text" placeholder="e.g. P.O. Box 63" value={instPostOffice} onChange={(e) => setInstPostOffice(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className={cn(fieldLabel, 'mb-1.5')}>Building / plot (optional)</label>
                <Input type="text" placeholder="e.g. Plot 12" value={instHouseNo} onChange={(e) => setInstHouseNo(e.target.value)} />
              </div>
              <div className="sm:col-span-2 bg-slate-50/90 border border-slate-200/80 rounded-xl p-3 space-y-1">
                <div className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" />
                  <span>Address preview</span>
                </div>
                <p className="text-xs text-slate-700">{computedAddress}</p>
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-5 border-t border-slate-100">
            {sectionTitle(<Phone className="w-4 h-4 text-indigo-600" />, 'Contact details')}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={fieldLabel}>Phone</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Phone className="h-4 w-4" />
                  </div>
                  <Input type="text" placeholder={`${country.phone.dialCode} ${country.phone.placeholder}`} value={mobile} onChange={(e) => setMobile(sanitizePhone(e.target.value))} className="pl-10 font-mono" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className={fieldLabel}>Email</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <Input type="email" placeholder="e.g. info@yourschool.edu" value={email} onChange={(e) => setEmail(sanitizeEmailOrUrl(e.target.value))} className="pl-10" />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className={fieldLabel}>Website (optional)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Globe className="h-4 w-4" />
                  </div>
                  <Input type="text" placeholder="e.g. www.yourschool.edu" value={website} onChange={(e) => setWebsite(sanitizeEmailOrUrl(e.target.value))} className="pl-10" />
                </div>
              </div>
              {activeProfile.identifiers.examCentre.applicable && (
                <div className="space-y-1.5 sm:col-span-2">
                  <label className={fieldLabel}>{activeProfile.identifiers.examCentre.labelEn}</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Award className="h-4 w-4" />
                    </div>
                    <Input type="text" placeholder="Optional" value={examCenter} onChange={(e) => setExamCenter(e.target.value)} className="pl-10" />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
            <Button type="button" variant="outline" onClick={() => { setStep(2); scrollToTop(); }} className="sm:w-1/3 h-11">
              <ArrowLeft className="w-4 h-4" />
              Back
            </Button>
            <Button type="submit" className="sm:w-2/3 h-11">
              {saasUsername ? 'Next: Confirm account' : 'Next: Admin login'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </form>
      )}

      {step === 4 && (
        <form onSubmit={handleFinishOnboarding} className="space-y-5">
          <div className="bg-teal-50/70 border border-teal-200/70 rounded-xl px-4 py-3 text-xs sm:text-sm text-teal-900 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-600" />
            <p className="leading-relaxed">
              {saasUsername ? `Your ${country.countryName} ${activeProfile.typeLabelEn.toLowerCase()} is configured. Confirm your account password to finish.` : `Your ${country.countryName} ${activeProfile.typeLabelEn.toLowerCase()} is configured. Create the administrator login to finish.`}
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="onboarding-admin-username" className={fieldLabel}>
                  Admin username <span className="text-indigo-600">*</span>
                </label>
                <span className="text-[11px] text-indigo-600 font-medium">{instRegistrationNo.trim() ? 'From registration no.' : 'Default: admin'}</span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="h-4 w-4" />
                </div>
                <Input
                  id="onboarding-admin-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  readOnly={Boolean(saasUsername)}
                  onChange={(e) => { if (saasUsername) return; setIsUsernameCustomized(true); setUsername(sanitizeUsername(e.target.value)); }}
                  placeholder="admin"
                  className="pl-10 h-11 font-semibold font-mono"
                />
              </div>
              <p className="text-[11px] text-slate-500">{saasUsername ? 'This is the username you registered with.' : 'You can change the username if you prefer.'}</p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="onboarding-admin-password" className={fieldLabel}>
                  {saasUsername ? 'Your account password' : 'New password'} <span className="text-indigo-600">*</span>
                </label>
                <span className={cn('text-[11px] font-semibold', password.length >= MIN_PASSWORD_LENGTH ? 'text-teal-600' : 'text-slate-400')}>
                  {`${password.length}/${MIN_PASSWORD_LENGTH} characters`}
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <Input
                  id="onboarding-admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={saasUsername ? 'current-password' : 'new-password'}
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  placeholder={saasUsername ? 'The password you chose when registering' : `At least ${MIN_PASSWORD_LENGTH} characters`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10 h-11"
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">{`Must be at least ${MIN_PASSWORD_LENGTH} characters long (a passphrase is recommended).`}</p>
            </div>
          </div>

          <div className="pt-3 flex flex-col sm:flex-row gap-3">
            <Button type="button" variant="outline" onClick={() => { setStep(3); scrollToTop(); }} className="sm:w-1/3 h-11">
              <ArrowLeft className="w-4 h-4" />
              Back
            </Button>
            <motion.div whileHover={{ scale: isSubmitting ? 1 : 1.01 }} whileTap={{ scale: isSubmitting ? 1 : 0.985 }} onHoverStart={() => setIsCtaHovered(true)} onHoverEnd={() => setIsCtaHovered(false)} className="sm:w-2/3">
              <Button type="submit" disabled={isSubmitting} className={cn('w-full h-11 relative overflow-hidden', isCtaHovered && !isSubmitting ? 'shadow-lg shadow-indigo-500/25' : '')}>
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {isSubmitting ? 'Saving...' : 'Complete setup & launch'}
                  {!isSubmitting && <CheckCircle2 className="w-4 h-4" />}
                </span>
              </Button>
            </motion.div>
          </div>
        </form>
      )}
      <OnboardingBackupRestoreModal isOpen={isBackupRestoreOpen} onClose={() => setIsBackupRestoreOpen(false)} isBn={false} />
    </EWebCityEduOnboardingShell>
  );
}
