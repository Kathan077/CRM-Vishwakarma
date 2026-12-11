import { env } from '../config/env.js';
import { closeMasterDb, connectMasterDb } from '../config/masterDb.js';
import { getTenantModels } from '../config/tenantDbManager.js';
import { logger } from '../config/logger.js';

const DEFAULT_COMPANIES = [
  {
    name: 'Vishwakarma Plast - Proprietor',
    slug: 'vishwakarma-plast-1',
    codePrefix: 'VP1',
    sharedGroup: 'vishwakarma-plast',
    dataDbPrefix: 'vp1',
    logoPath: '/storage/logos/vishwakarma-plast-logo.jpg',
    gstNumber: '24AAACV1111A1Z1',
    address: {
      street: 'B-21, Akshardham Industrial Estate, Nr. Panchratna Estate, Vatva',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pincode: '382445'
    },
    phone: '+91-7202074499',
    email: 'info.vishwakarmaplast@gmail.com',
    website: 'www.vishwakarmaplast.com',
    bankDetails: {
      bankName: 'HDFC Bank Ltd.',
      accountName: 'Vishwakarma Plast',
      accountType: 'Current Account',
      accountNumber: '50200097118921',
      ifscCode: 'HDFC0005157',
      swiftCode: '',
      branch: 'Vastral',
      branchAddress:
        'Ground Floor, Shop No. A-9, Pushpak Business Centre, SP Ring Road, Near Vastral Metro Station, Vastral, Ahmedabad-382418, Gujarat, India'
    }
  },
  {
    name: 'Vishwakarma Plast - Partner',
    slug: 'vishwakarma-plast-2',
    codePrefix: 'VP2',
    sharedGroup: 'vishwakarma-plast',
    dataDbPrefix: 'vp1',
    logoPath: '/storage/logos/vishwakarma-plast-logo.jpg',
    gstNumber: '24AAACV2222A1Z2',
    address: {
      street: 'Plot 202, Sachin GIDC',
      city: 'Surat',
      state: 'Gujarat',
      pincode: '394230'
    },
    phone: '+91-9800000002',
    email: 'unit2@vishwakarmaplast.com'
  },
  {
    name: 'Vishwakarma Extrusion Technik',
    slug: 'vishwakarma-plast-3',
    codePrefix: 'VP3',
    sharedGroup: '',
    dataDbPrefix: 'vp3',
    logoPath: '/storage/logos/vishwakarma-extrusion-logo.jpg',
    gstNumber: '24AAACV3333A1Z3',
    address: {
      street: 'Plot 303, Metoda GIDC',
      city: 'Rajkot',
      state: 'Gujarat',
      pincode: '360021'
    },
    phone: '+91-9800000003',
    email: 'unit3@vishwakarmaplast.com'
  }
];

const seedCompanies = async () => {
  const { models } = await connectMasterDb();
  const { Company } = models;

  for (const item of DEFAULT_COMPANIES) {
    const { dataDbPrefix, ...companyData } = item;
    const dbName = `${env.tenantDbPrefix}${item.codePrefix.toLowerCase()}`.slice(0, 36);
    const dataDbName = `${env.tenantDbPrefix}${dataDbPrefix}`.slice(0, 36);
    const existing = await Company.findOne({ slug: item.slug });
    if (!existing) {
      await Company.create({ ...companyData, dbName, dataDbName });
      getTenantModels(dataDbName);
      logger.info(`Seeded company: ${item.name} -> DB: ${dbName} (Data: ${dataDbName})`);
    } else {
      let changed = false;
      if (existing.name !== item.name) {
        existing.name = item.name;
        changed = true;
      }
      if (existing.dbName !== dbName) {
        existing.dbName = dbName;
        changed = true;
      }
      if (existing.dataDbName !== dataDbName) {
        existing.dataDbName = dataDbName;
        changed = true;
      }
      if (existing.sharedGroup !== item.sharedGroup) {
        existing.sharedGroup = item.sharedGroup;
        changed = true;
      }
      if (!existing.logoPath) {
        existing.logoPath = item.logoPath;
        changed = true;
      }
      if (changed) {
        await existing.save();
        logger.info(`Updated company config: ${item.name} -> DB: ${dbName} (Data: ${dataDbName})`);
      } else {
        logger.info(`Company already up to date: ${item.name}`);
      }
      getTenantModels(dataDbName);
    }
  }
};

seedCompanies()
  .catch((err) => {
    logger.error('Companies seeder failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeMasterDb();
  });
