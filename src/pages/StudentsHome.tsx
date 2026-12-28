import React from 'react';
import { SubModuleGrid } from '../components/SubModuleGrid';
import { getModulesByCategory } from '../data/capabilityRegistry';

const StudentsHome = () => {
  return (
    <SubModuleGrid
      titleEn="Student Management"
      titleBn="Student Management"
      descriptionEn="Manage student admission, profiles, attendance, and alumni."
      descriptionBn="Students Admission, Profile, Attendance And whichNo ManagementNo Please do."
      modules={getModulesByCategory('students')}
    />
  );
};

export default StudentsHome;
