import React from 'react';
import { SubModuleGrid } from '../components/SubModuleGrid';
import { getModulesByCategory } from '../data/capabilityRegistry';

const Administration = () => {
  return (
    <SubModuleGrid
      titleEn="Administration"
      titleBn="Administration"
      descriptionEn="Manage committees, notices, meetings, and official documents."
      descriptionBn="Committee, Notice,  And official Documents ManagementNo Please do."
      modules={getModulesByCategory('committee')}
    />
  );
};

export default Administration;
