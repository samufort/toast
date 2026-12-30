/* eslint-disable */
/**
 * Demo data for local development: a few `DEMO-` assets with tasks spread
 * around today so the Tâches calendar has something to show.
 *
 *   npm run seed:demo -w @abritek/toast-api        (re-runnable: wipes previous DEMO- rows first)
 *
 * Uses the existing asset types, the first team and the admitted users. Writes
 * AssetHistory rows the same way the services do so the timelines look real.
 * Never run this against production — it deletes anything whose identifier
 * starts with "DEMO-" and any software asset whose name starts with "DEMO ".
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function daysFromToday(n) {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

function daysAgoTs(n, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function main() {
  const types = await prisma.assetType.findMany({ orderBy: { order: 'asc' } });
  const byKey = Object.fromEntries(types.map((t) => [t.key, t.id]));
  const pick = (key) => byKey[key] ?? types[0]?.id;
  if (!types.length) throw new Error('Aucun type d’actif — lancez d’abord les migrations.');

  const teams = await prisma.team.findMany({ orderBy: { name: 'asc' } });
  let ti = teams.find((t) => t.name === 'TI') ?? teams[0];
  if (!ti) ti = await prisma.team.create({ data: { name: 'TI' } });
  let maintenance = teams.find((t) => t.name === 'Entretien');
  if (!maintenance) maintenance = await prisma.team.create({ data: { name: 'Entretien' } });

  const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  const actor = users[0] ?? null;
  const assignee = (i) => (users.length ? users[i % users.length].id : null);

  // Wipe previous demo rows (history + tasks + attachments cascade from the asset).
  const old = await prisma.physicalAsset.findMany({
    where: { identifier: { startsWith: 'DEMO-' } },
    select: { id: true },
  });
  if (old.length) {
    await prisma.physicalAsset.deleteMany({ where: { id: { in: old.map((a) => a.id) } } });
    console.log(`Supprimé ${old.length} actifs DEMO- existants.`);
  }

  const assetsSpec = [
    {
      identifier: 'DEMO-SRV-01',
      type: 'SERVER',
      brand: 'Dell',
      model: 'PowerEdge R750',
      supplier: 'CDW',
      price: 1249900,
      ownerType: 'SECTOR',
      sector: 'INFORMATIQUE_BUREAU',
      serial: 'SRV7A2K9Q',
      label: 'Hyperviseur principal',
    },
    {
      identifier: 'DEMO-FW-01',
      type: 'FIREWALL',
      brand: 'Fortinet',
      model: 'FortiGate 100F',
      supplier: 'Insight',
      price: 389900,
      ownerType: 'SECTOR',
      sector: 'INFORMATIQUE_BUREAU',
      serial: 'FG100F3X1',
      label: 'Pare-feu siège',
    },
    {
      identifier: 'DEMO-CAM-EXP-02',
      type: 'CAMERA',
      brand: 'Axis',
      model: 'P3265-LVE',
      supplier: 'Anixter',
      price: 129900,
      ownerType: 'SECTOR',
      sector: 'EXPEDITION',
      serial: 'AX3265E77',
      label: 'Quai 2',
    },
    {
      identifier: 'DEMO-PRN-PEINT-01',
      type: 'LABEL_PRINTER',
      brand: 'Zebra',
      model: 'ZT411',
      supplier: 'Barcodes Inc',
      price: 289900,
      ownerType: 'SECTOR',
      sector: 'PEINTURE',
      serial: 'ZT411P88',
      team: maintenance,
      label: 'Étiquetage peinture',
    },
    {
      identifier: 'DEMO-LAP-042',
      type: 'COMPUTER',
      brand: 'Lenovo',
      model: 'ThinkPad T14 Gen 5',
      supplier: 'Lenovo',
      price: 189900,
      ownerType: 'EMPLOYEE',
      employee: 'Marie-Ève Tremblay',
      serial: 'PF4T14G5Z',
      label: null,
    },
    {
      identifier: 'DEMO-WIFI-MONT-03',
      type: 'WIFI_TRANSMITTER',
      brand: 'Ubiquiti',
      model: 'U6 Enterprise',
      supplier: 'UI Store',
      price: 42900,
      ownerType: 'SECTOR',
      sector: 'MONTAGE_FENETRES',
      serial: 'U6E55A1',
      label: 'Montage fenêtres — plafond',
    },
  ];

  const assets = {};
  for (const a of assetsSpec) {
    const row = await prisma.physicalAsset.create({
      data: {
        identifier: a.identifier,
        typeId: pick(a.type),
        teamId: (a.team ?? ti).id,
        brand: a.brand,
        model: a.model,
        purchaseDate: daysFromToday(-400 - Math.floor(Math.random() * 300)),
        supplier: a.supplier,
        priceCents: a.price,
        ownerType: a.ownerType,
        ownerEmployee: a.ownerType === 'EMPLOYEE' ? a.employee : null,
        ownerSector: a.ownerType === 'SECTOR' ? a.sector : null,
        warrantyEndDate: daysFromToday(200 + Math.floor(Math.random() * 500)),
        prextraInvoice: `PX-${Math.floor(10000 + Math.random() * 89999)}`,
        serialNumber: a.serial,
        label: a.label,
        customFields: {},
        createdById: actor?.id ?? null,
        history: {
          create: {
            actorId: actor?.id ?? null,
            action: 'CREATED',
            changes: {},
            createdAt: daysAgoTs(60),
          },
        },
      },
    });
    assets[a.identifier] = row.id;
  }
  console.log(`Créé ${assetsSpec.length} actifs DEMO-.`);

  // due: days from today (null = no deadline). lastDone: days ago or null.
  const tasksSpec = [
    // En retard
    {
      asset: 'DEMO-SRV-01',
      name: 'Vérifier les sauvegardes Veeam',
      team: ti,
      due: -12,
      rec: [1, 'WEEK'],
      assignee: 0,
      desc: 'Confirmer la réussite des jobs et tester une restauration de fichier.',
      checklist: [
        'Confirmer la réussite des jobs de la semaine',
        'Restaurer un fichier au hasard',
        'Vérifier l’espace libre du dépôt',
      ],
    },
    {
      asset: 'DEMO-FW-01',
      name: 'Appliquer les mises à jour FortiOS',
      team: ti,
      due: -3,
      rec: [3, 'MONTH'],
      assignee: 1,
    },
    {
      asset: 'DEMO-CAM-EXP-02',
      name: 'Nettoyer le dôme et vérifier le champ de vision',
      team: maintenance,
      due: -1,
      rec: [6, 'MONTH'],
      assignee: null,
    },
    // Aujourd'hui
    {
      asset: 'DEMO-PRN-PEINT-01',
      name: 'Nettoyer la tête d’impression',
      team: maintenance,
      due: 0,
      rec: [2, 'WEEK'],
      assignee: 0,
      checklist: [
        'Mettre l’imprimante hors tension',
        'Nettoyer la tête à l’alcool isopropylique',
        'Nettoyer le rouleau',
        'Imprimer une étiquette de test',
      ],
      checked: 2,
    },
    {
      asset: 'DEMO-LAP-042',
      name: 'Renouveler le certificat VPN',
      team: ti,
      due: 0,
      rec: null,
      assignee: 1,
    },
    // Cette semaine
    {
      asset: 'DEMO-SRV-01',
      name: 'Révision des alertes iDRAC',
      team: ti,
      due: 2,
      rec: [1, 'MONTH'],
      assignee: 1,
    },
    {
      asset: 'DEMO-WIFI-MONT-03',
      name: 'Relevé de couverture WiFi',
      team: ti,
      due: 4,
      rec: [1, 'YEAR'],
      assignee: null,
      desc: 'Marcher l’atelier avec l’analyseur, noter les zones sous -70 dBm.',
    },
    {
      asset: 'DEMO-FW-01',
      name: 'Revue des règles de pare-feu',
      team: ti,
      due: 6,
      rec: [6, 'MONTH'],
      assignee: 0,
    },
    // Plus tard ce mois / mois suivant
    {
      asset: 'DEMO-CAM-EXP-02',
      name: 'Vérifier la rétention des enregistrements',
      team: ti,
      due: 9,
      rec: [3, 'MONTH'],
      assignee: 1,
    },
    {
      asset: 'DEMO-PRN-PEINT-01',
      name: 'Remplacer le rouleau d’entraînement',
      team: maintenance,
      due: 13,
      rec: [1, 'YEAR'],
      assignee: null,
    },
    {
      asset: 'DEMO-LAP-042',
      name: 'Inventaire physique et photo',
      team: ti,
      due: 17,
      rec: null,
      assignee: 0,
    },
    {
      asset: 'DEMO-SRV-01',
      name: 'Test de bascule UPS',
      team: maintenance,
      due: 21,
      rec: [1, 'YEAR'],
      assignee: 1,
      desc: 'Coordonner avec la production : fenêtre de 15 min.',
    },
    {
      asset: 'DEMO-WIFI-MONT-03',
      name: 'Mise à jour du firmware UniFi',
      team: ti,
      due: 25,
      rec: [2, 'MONTH'],
      assignee: 0,
    },
    {
      asset: 'DEMO-FW-01',
      name: 'Rotation des clés IPsec',
      team: ti,
      due: 33,
      rec: [1, 'YEAR'],
      assignee: null,
    },
    {
      asset: 'DEMO-CAM-EXP-02',
      name: 'Remplacement de la carte SD',
      team: maintenance,
      due: 41,
      rec: [2, 'YEAR'],
      assignee: 1,
    },
    // Terminées / annulées récemment
    {
      asset: 'DEMO-SRV-01',
      name: 'Remplacer le disque en pré-panne (baie 4)',
      team: ti,
      due: -5,
      rec: null,
      assignee: 0,
      status: 'DONE',
      lastDone: 5,
    },
    {
      asset: 'DEMO-LAP-042',
      name: 'Migration vers Windows 11',
      team: ti,
      due: -8,
      rec: null,
      assignee: 1,
      status: 'DONE',
      lastDone: 7,
    },
    {
      asset: 'DEMO-PRN-PEINT-01',
      name: 'Calibrer les capteurs d’étiquettes',
      team: maintenance,
      due: 3,
      rec: null,
      assignee: null,
      status: 'CANCELLED',
    },
    // Sans échéance
    {
      asset: 'DEMO-WIFI-MONT-03',
      name: 'Documenter l’emplacement sur le plan',
      team: ti,
      due: null,
      rec: null,
      assignee: null,
    },
  ];

  let n = 0;
  for (const t of tasksSpec) {
    const assetId = assets[t.asset];
    const status = t.status ?? 'SCHEDULED';
    const assigneeId = t.assignee === null ? null : assignee(t.assignee);
    const createdAt = daysAgoTs(30 + Math.floor(Math.random() * 20));
    const task = await prisma.assetTask.create({
      data: {
        assetId,
        name: t.name,
        description: t.desc ?? null,
        teamId: t.team.id,
        assigneeId,
        recurrenceInterval: t.rec ? t.rec[0] : null,
        recurrenceUnit: t.rec ? t.rec[1] : null,
        dueDate: t.due === null ? null : daysFromToday(t.due),
        lastDoneAt: t.lastDone ? daysAgoTs(t.lastDone, 14) : null,
        status,
        createdAt,
        checklist: {
          create: (t.checklist ?? []).map((label, order) => ({
            label,
            order,
            doneAt: order < (t.checked ?? 0) ? daysAgoTs(0, 8) : null,
            doneById: order < (t.checked ?? 0) ? assigneeId : null,
          })),
        },
      },
    });
    const hist = [
      {
        assetId,
        taskId: task.id,
        actorId: actor?.id ?? null,
        action: 'TASK_SCHEDULED',
        createdAt,
        changes: task.dueDate
          ? { dueDate: { from: null, to: task.dueDate.toISOString().slice(0, 10) } }
          : {},
      },
    ];
    if (assigneeId) {
      const u = users.find((x) => x.id === assigneeId);
      hist.push({
        assetId,
        taskId: task.id,
        actorId: actor?.id ?? null,
        action: 'TASK_ASSIGNED',
        createdAt: new Date(createdAt.getTime() + 60_000),
        changes: { assignee: { from: null, to: u.displayName ?? u.email } },
      });
    }
    if (status === 'DONE') {
      hist.push({
        assetId,
        taskId: task.id,
        actorId: assigneeId ?? actor?.id ?? null,
        action: 'TASK_DONE',
        createdAt: task.lastDoneAt,
        changes: {},
        notes: 'Fait sans incident.',
      });
    }
    if (status === 'CANCELLED') {
      hist.push({
        assetId,
        taskId: task.id,
        actorId: actor?.id ?? null,
        action: 'TASK_CANCELLED',
        createdAt: daysAgoTs(2, 16),
        changes: {},
        notes: 'Capteurs remplacés avec l’imprimante — plus nécessaire.',
      });
    }
    await prisma.assetHistory.createMany({ data: hist });
    n++;
  }
  console.log(
    `Créé ${n} tâches de démonstration (en retard, aujourd’hui, à venir, effectuées, annulées).`,
  );

  // ---- Software assets (names prefixed DEMO so the wipe above can find them) ----
  const oldSw = await prisma.softwareAsset.findMany({
    where: { name: { startsWith: 'DEMO ' } },
    select: { id: true },
  });
  if (oldSw.length)
    await prisma.softwareAsset.deleteMany({ where: { id: { in: oldSw.map((x) => x.id) } } });

  const swSpec = [
    {
      name: 'DEMO Microsoft 365 E3',
      publisher: 'Microsoft',
      version: null,
      category: 'OFFICE_SUITE',
      licenseType: 'SUBSCRIPTION',
      seats: 25,
      price: 4600,
      billing: 'MONTHLY',
      expiry: 40,
      term: [1, 'YEAR'],
      auto: true,
      supplier: 'Microsoft',
      owner: 'INFORMATIQUE_BUREAU',
      installs: ['DEMO-LAP-042'],
      people: ['Marie-Ève Tremblay', 'Jean-François Côté', 'Nadia Bouchard', 'Samuel Fortin'],
    },
    {
      name: 'DEMO AutoCAD LT',
      publisher: 'Autodesk',
      version: '2026',
      category: 'CAD_ENGINEERING',
      licenseType: 'SUBSCRIPTION',
      seats: 2,
      price: 69000,
      billing: 'YEARLY',
      expiry: -12,
      term: [1, 'YEAR'],
      auto: false,
      supplier: 'Autodesk',
      owner: 'MONTAGE_FENETRES',
      installs: [],
      people: ['Marie-Ève Tremblay', 'Luc Gagnon'],
    },
    {
      name: 'DEMO Windows Server Standard',
      publisher: 'Microsoft',
      version: '2022',
      category: 'OPERATING_SYSTEM',
      licenseType: 'PERPETUAL',
      seats: 1,
      price: 129900,
      billing: 'ONE_TIME',
      expiry: null,
      supplier: 'CDW',
      owner: 'INFORMATIQUE_BUREAU',
      installs: ['DEMO-SRV-01'],
      key: 'XXXXX-XXXXX-XXXXX-XXXXX-XXXXX',
    },
    {
      name: 'DEMO Veeam Backup & Replication',
      publisher: 'Veeam',
      version: '12',
      category: 'BACKUP_INFRASTRUCTURE',
      licenseType: 'SUBSCRIPTION',
      seats: 10,
      price: 185000,
      billing: 'YEARLY',
      expiry: 75,
      term: [3, 'YEAR'],
      auto: false,
      supplier: 'Insight',
      owner: 'INFORMATIQUE_BUREAU',
      installs: ['DEMO-SRV-01'],
    },
    {
      name: 'DEMO FortiGuard UTP',
      publisher: 'Fortinet',
      version: null,
      category: 'SECURITY',
      licenseType: 'SUBSCRIPTION',
      seats: 1,
      price: 98000,
      billing: 'YEARLY',
      expiry: 18,
      term: [1, 'YEAR'],
      auto: true,
      supplier: 'Insight',
      owner: 'INFORMATIQUE_BUREAU',
      installs: ['DEMO-FW-01'],
    },
    {
      name: 'DEMO Antidote',
      publisher: 'Druide',
      version: '12',
      category: 'OFFICE_SUITE',
      licenseType: 'PERPETUAL',
      seats: 5,
      price: 0,
      billing: 'ONE_TIME',
      expiry: null,
      supplier: 'Druide',
      owner: null,
      installs: [],
      people: ['Nadia Bouchard', 'Pierre Lavoie'],
      seatDetails: {
        'Nadia Bouchard': { price: 12995, daysAgo: 400, key: 'ANT-2025-NB-7731' },
        'Pierre Lavoie': { price: 13995, daysAgo: 60, key: 'ANT-2026-PL-0412' },
      },
    },
    {
      name: 'DEMO 7-Zip',
      publisher: '7-Zip',
      version: '24.08',
      category: 'UTILITY',
      licenseType: 'FREE',
      seats: null,
      price: 0,
      billing: 'ONE_TIME',
      expiry: null,
      supplier: null,
      owner: null,
      installs: ['DEMO-LAP-042', 'DEMO-SRV-01'],
    },
    {
      name: 'DEMO Zebra Designer Pro',
      publisher: 'Zebra',
      version: '3',
      category: 'UTILITY',
      licenseType: 'PERPETUAL',
      seats: 1,
      price: 39900,
      billing: 'ONE_TIME',
      expiry: null,
      supplier: 'Barcodes Inc',
      owner: 'PEINTURE',
      installs: ['DEMO-LAP-042'],
    },
  ];
  let m = 0;
  for (const w of swSpec) {
    const row = await prisma.softwareAsset.create({
      data: {
        name: w.name,
        teamId: ti.id,
        publisher: w.publisher,
        version: w.version,
        category: w.category,
        licenseType: w.licenseType,
        seats: w.seats,
        licenseKey: w.key ?? null,
        purchaseDate: daysFromToday(-300),
        expiryDate: w.expiry === null ? null : daysFromToday(w.expiry),
        renewalInterval: w.term ? w.term[0] : null,
        renewalUnit: w.term ? w.term[1] : null,
        autoRenew: !!w.auto,
        priceCents: w.price,
        billingPeriod: w.billing,
        supplier: w.supplier,
        prextraInvoice: w.price ? `PX-${Math.floor(10000 + Math.random() * 89999)}` : null,
        ownerType: w.owner ? 'SECTOR' : null,
        ownerSector: w.owner,
        createdById: actor?.id ?? null,
        history: {
          create: {
            actorId: actor?.id ?? null,
            action: 'CREATED',
            changes: {},
            createdAt: daysAgoTs(45),
          },
        },
        installations: {
          create: [
            ...w.installs
              .filter((i) => assets[i])
              .map((i) => ({ physicalAssetId: assets[i], installedAt: daysFromToday(-200) })),
            ...(w.people ?? []).map((name) => {
              const d = w.seatDetails?.[name];
              return {
                assigneeName: name,
                installedAt: daysFromToday(d ? -d.daysAgo : -150),
                purchaseDate: d ? daysFromToday(-d.daysAgo) : null,
                priceCents: d ? d.price : null,
                licenseKey: d ? d.key : null,
              };
            }),
          ],
        },
      },
    });
    for (const label of [...w.installs.filter((i) => assets[i]), ...(w.people ?? [])]) {
      await prisma.softwareAssetHistory.create({
        data: {
          softwareAssetId: row.id,
          actorId: actor?.id ?? null,
          action: 'INSTALLATION_ADDED',
          changes: { installation: { from: null, to: label } },
          createdAt: daysAgoTs(40),
        },
      });
    }
    m++;
  }
  console.log(`Créé ${m} actifs logiciels DEMO (dont 1 expiré, 2 qui expirent bientôt).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
