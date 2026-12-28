import React from 'react';
import { Student, Institution, StudentIdCardSettings } from '../../types';
import { Format1StudentCard } from './Format1StudentCard';

interface StudentIdCardItemProps {
  student: Student;
  institution: Institution;
  settings: StudentIdCardSettings;
  side: 'front' | 'back';
  isPrintMode?: boolean;
}

/**
 * Standard Student ID Card Item.
 * Two designs: the classic navy and gold card (format_1) and the bright badge for younger pupils (format_2).
 */
export const StudentIdCardItem: React.FC<StudentIdCardItemProps> = ({
  student,
  institution,
  settings,
  side,
}) => {
  return (
    <Format1StudentCard
      student={student}
      institution={institution}
      settings={settings}
      side={side}
    />
  );
};
