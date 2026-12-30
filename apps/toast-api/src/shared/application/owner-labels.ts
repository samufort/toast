import { OwnerType, Sector } from '@prisma/client';

/**
 * French labels used by the CSV export. Mirror of OWNER_TYPE_LABEL /
 * SECTOR_LABEL in apps/toast-web/src/shared/labels.ts — keep both in sync when a
 * sector is added or renamed.
 */
export const OWNER_TYPE_LABEL: Record<OwnerType, string> = {
  EMPLOYEE: 'Employé',
  SECTOR: 'Secteur',
};

export const SECTOR_LABEL: Record<Sector, string> = {
  RECEPTION: 'Département Réception',
  PREPARATION_BAS: 'Département zone préparation bas',
  PREPARATION_HAUT: 'Département zone préparation haut',
  MONTAGE_PORTE: 'Département montage porte',
  MONTAGE_FENETRES: 'Département montage fenêtres',
  MONTAGE_OB_PP: 'Département montage OB/PP',
  PEINTURE: 'Département de peinture',
  SPECIAUX: 'Département de spéciaux',
  EXPEDITION: 'Département expédition',
  ENTRETIEN: 'Département d’entretien',
  EXTERIEUR_BATIMENT_GARAGE: 'Extérieur bâtiment et garage',
  INFORMATIQUE_BUREAU: 'Informatique bureau',
  ROTOX: 'Département Rotox',
};
