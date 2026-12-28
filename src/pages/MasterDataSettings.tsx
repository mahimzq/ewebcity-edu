import React from 'react';
import { Layers } from 'lucide-react';
import { MasterDataSettings as MasterDataComponent } from '../components/MasterDataSettings';
import { ModulePageHeader } from '../components/common/ModulePageHeader';
import { InstitutionSubNav } from '../components/institution/InstitutionSubNav';
import { useAppStore } from '../store/useAppStore';

export const MasterDataSettingsPage: React.FC = () => {
  const language = useAppStore(state => state.language);
  const isBn = language === 'bn';

  return (
    <div className="space-y-5">
      <ModulePageHeader
        icon={<Layers className="w-5 h-5 text-amber-600" />}
        breadcrumbs={[
          { label: 'Institution', to: '/institution' },
          { label: 'Master Data Settings' },
        ]}
        title={'Master Data Settings'}
        subtitle={
          'Manage central lookup lists for banks, MFS, facilities, quotas and institutional metadata.'
        }
        tabs={<InstitutionSubNav />}
      />

      <MasterDataComponent />
    </div>
  );
};

export default MasterDataSettingsPage;
