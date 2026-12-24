'use client';

import { useLanguage } from '@/contexts/LanguageContext';

/** Standing "follow your doctor / pharmacist" line, shown with or without a health profile. */
export function MedicalNotice({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  return <p className={`text-xs text-muted leading-relaxed ${className}`}>※ {t.medicalNotice}</p>;
}
