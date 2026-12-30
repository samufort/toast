import { BillingPeriod, LicenseType, RecurrenceUnit, SoftwareCategory } from '@prisma/client';

/** French labels for the CSV export — mirror of apps/toast-web/src/shared/labels.ts. */
export const SOFTWARE_CATEGORY_LABEL: Record<SoftwareCategory, string> = {
  OPERATING_SYSTEM: 'Système d’exploitation',
  OFFICE_SUITE: 'Bureautique',
  CAD_ENGINEERING: 'CAO / ingénierie',
  ERP_BUSINESS: 'ERP / gestion',
  SECURITY: 'Sécurité',
  BACKUP_INFRASTRUCTURE: 'Sauvegarde / infrastructure',
  COMMUNICATION: 'Communication',
  DEVELOPMENT: 'Développement',
  UTILITY: 'Utilitaire',
  OTHER: 'Autre',
};

export const LICENSE_TYPE_LABEL: Record<LicenseType, string> = {
  PERPETUAL: 'Perpétuelle',
  SUBSCRIPTION: 'Abonnement',
  OEM: 'OEM',
  FREE: 'Gratuit / libre',
  TRIAL: 'Essai',
};

export const BILLING_PERIOD_LABEL: Record<BillingPeriod, string> = {
  ONE_TIME: 'Paiement unique',
  MONTHLY: 'Mensuel',
  YEARLY: 'Annuel',
};

export const RECURRENCE_UNIT_LABEL: Record<RecurrenceUnit, string> = {
  DAY: 'jour(s)',
  WEEK: 'semaine(s)',
  MONTH: 'mois',
  YEAR: 'an(s)',
};
