import React from 'react';
import { SubModuleGrid } from '../components/SubModuleGrid';
import { getModulesByCategory } from '../data/capabilityRegistry';

const Institution = () => {
  return (
    <SubModuleGrid
      titleEn="Institution & Resources"
      titleBn="Institution and Position"
      descriptionEn="Manage campus, inventory, library, and other institutional resources."
      descriptionBn="whichPass, nt, Library And Other Institutional Position ManagementNo Please do."
      modules={getModulesByCategory('institution')}
    />
  );
};

export default Institution;
