import React from 'react';
import { SubModuleGrid } from '../components/SubModuleGrid';
import { getModulesByCategory } from '../data/capabilityRegistry';

const Academic = () => {
  return (
    <SubModuleGrid
      titleEn="Academic"
      titleBn="Academic"
      descriptionEn="Manage classes, subjects, routines, and examinations."
      descriptionBn="class, Subject, Routine And Exam ManagementNo Please do."
      modules={getModulesByCategory('academic')}
    />
  );
};

export default Academic;
