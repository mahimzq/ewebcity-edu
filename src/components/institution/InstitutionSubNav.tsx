import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Info, MapPin, Layers, Building2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

/**
 * Shared sub-navigation bar for Institution settings pages.
 * Eliminates verbatim copy-pasted tab bars across InstitutionSettings,
 * AddressManagement, MasterDataSettings, and HostelManagementPage.
 */
export const InstitutionSubNav: React.FC = () => {
  const location = useLocation();
  const language = useAppStore((s) => s.language);
  const isBn = language === 'bn';

  const items = [
    {
      to: '/institution/settings',

      labelBn: 'Institutions Information',

      labelEn: 'Institute Information',

      icon: Info,
    },
    {
      to: '/institution/address',

      labelBn: 'Address and  to data',

      labelEn: 'Address & Locations',

      icon: MapPin,
    },
    {
      to: '/institution/master-data',

      labelBn: 'Months data Settings',

      labelEn: 'Master Data Settings',

      icon: Layers,
    },
    {
      to: '/institution/hostel',

      labelBn: ' and or',

      labelEn: 'Hostel & Dormitory',

      icon: Building2,
    },
  ];

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
      {items.map((item) => {
        const Icon = item.icon;
        const active = location.pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              active
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{isBn ? item.labelBn : item.labelEn}</span>
          </Link>
        );
      })}
    </div>
  );
};
