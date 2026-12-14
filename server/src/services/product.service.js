import { ApiError } from '../utils/ApiError.js';
import {
  parsePaginationParams,
  buildPaginationMeta,
  buildSearchRegex
} from '../utils/paginationHelper.js';

export const listProducts = async (tenantModels, query = {}) => {
  const { Product } = tenantModels;
  const { page, limit, skip, sort } = parsePaginationParams(query);

  const filter = {};
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true';
  }
  if (query.search) {
    const regex = buildSearchRegex(query.search);
    filter.$or = [{ name: regex }, { sku: regex }, { hsnCode: regex }, { description: regex }];
  }

  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter)
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, limit)
  };
};

export const getProductById = async (tenantModels, productId) => {
  const { Product } = tenantModels;
  const product = await Product.findById(productId).lean();
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }
  return product;
};

export const createProduct = async (tenantModels, payload, actor) => {
  const { Product } = tenantModels;
  return Product.create({
    ...payload,
    createdBy: actor._id
  });
};

export const updateProduct = async (tenantModels, productId, payload) => {
  const { Product } = tenantModels;
  const product = await Product.findByIdAndUpdate(
    productId,
    { $set: payload },
    { new: true, runValidators: true }
  );
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }
  return product;
};

const STARTER_SPEC_PRESETS = [
  {
    title: '65MM Plain Universal Screw',
    category: 'SCREW',
    hsnCode: '8477',
    subSections: [
      {
        heading: 'SCREW',
        specs: [
          { label: 'Diameter & L/D Ratio', value: '65mm / 30:1' },
          { label: 'Design', value: 'Plain Universal Single Flight' },
          { label: 'MOC & Treatment', value: 'EN-41B Nitride Alloy Steel (65-68 HRC)' }
        ]
      }
    ]
  },
  {
    title: '65MM Barrier Maddock Mixing Screw',
    category: 'SCREW',
    hsnCode: '8477',
    subSections: [
      {
        heading: 'SCREW',
        specs: [
          { label: 'Diameter & L/D Ratio', value: '65mm / 32:1' },
          { label: 'Design', value: 'Barrier Flight + Maddock Mixing Section' },
          { label: 'MOC & Treatment', value: 'EN-41B Gas Nitrided, Hard Chrome Flutes' }
        ]
      }
    ]
  },
  {
    title: '65MM Nitrided Bi-Metallic Barrel',
    category: 'BARREL',
    hsnCode: '8477',
    subSections: [
      {
        heading: 'BARREL',
        specs: [
          { label: 'Bore Diameter', value: '65mm (H7 Tolerance)' },
          { label: 'Construction', value: 'EN-41B Nitrided / Centrifugal Bi-Metallic Liner' },
          { label: 'Feed Zone', value: 'Water Cooled Smooth / Helical Grooved Collar' }
        ]
      }
    ]
  },
  {
    title: '90MM Vented / Degassing Screw & Barrel Set',
    category: 'SCREW BARREL',
    hsnCode: '8477',
    subSections: [
      {
        heading: 'SCREW',
        specs: [
          { label: 'Diameter & L/D Ratio', value: '90mm / 34:1 Two-Stage Vented' },
          { label: 'MOC', value: 'EN-41B / Tungsten Carbide PTA Hard-faced Flights' }
        ]
      },
      {
        heading: 'BARREL',
        specs: [
          { label: 'Vent Port', value: 'Rectangular Vacuum Degassing Pocket' },
          { label: 'Surface Hardness', value: '950-1050 HV (Depth 0.55mm)' }
        ]
      }
    ]
  }
];

const STARTER_PAYMENT_TERMS = [
  '50% advance along with Order & Balance 50% against Performa Invoice before dispatch.',
  '30% advance with Purchase Order, 40% during manufacturing & 30% before dispatch.',
  '100% Advance against Proforma Invoice before dispatch.',
  '100% Irrevocable Letter of Credit (L/C) at Sight / Export Wire Transfer.'
];

export const listSpecPresets = async (tenantModels) => {
  const { TechSpecPreset } = tenantModels;
  const count = await TechSpecPreset.countDocuments();
  if (count === 0) {
    await TechSpecPreset.insertMany(STARTER_SPEC_PRESETS, { ordered: false }).catch(() => {});
  }
  return TechSpecPreset.find({ isActive: true }).sort({ category: 1, title: 1 }).lean();
};

export const createSpecPreset = async (tenantModels, payload, actor) => {
  const { TechSpecPreset } = tenantModels;
  const title = String(payload.title || '').trim();
  const category = String(payload.category || 'GENERAL').trim().toUpperCase();

  const existing = await TechSpecPreset.findOne({
    category,
    title: { $regex: `^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
  });
  if (existing) {
    existing.hsnCode = payload.hsnCode || existing.hsnCode;
    existing.subSections = payload.subSections || [];
    existing.description = payload.description || '';
    existing.isActive = true;
    await existing.save();
    return existing;
  }

  return TechSpecPreset.create({
    title,
    category,
    hsnCode: payload.hsnCode || '',
    subSections: payload.subSections || [],
    description: payload.description || '',
    createdBy: actor._id
  });
};

export const updateSpecPreset = async (tenantModels, presetId, payload) => {
  const { TechSpecPreset } = tenantModels;
  const title = String(payload.title || '').trim();
  const category = String(payload.category || 'GENERAL').trim().toUpperCase();

  const updated = await TechSpecPreset.findByIdAndUpdate(
    presetId,
    {
      $set: {
        title,
        category,
        hsnCode: payload.hsnCode || '',
        subSections: payload.subSections || [],
        description: payload.description || '',
        isActive: true
      }
    },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new ApiError(404, 'Specification preset not found');
  }
  return updated;
};

export const deleteSpecPreset = async (tenantModels, presetId) => {
  const { TechSpecPreset } = tenantModels;
  const deleted = await TechSpecPreset.findByIdAndDelete(presetId);
  if (!deleted) {
    throw new ApiError(404, 'Specification preset not found');
  }
  return deleted;
};

export const listPaymentTerms = async (tenantModels) => {
  const { MasterOption } = tenantModels;
  const existing = await MasterOption.find({ category: 'PAYMENT_TERM', isActive: true })
    .sort({ createdAt: 1 })
    .lean();
  if (existing.length === 0) {
    const docs = STARTER_PAYMENT_TERMS.map((lbl) => ({
      category: 'PAYMENT_TERM',
      label: lbl,
      value: lbl,
      isActive: true
    }));
    await MasterOption.insertMany(docs, { ordered: false }).catch(() => {});
    const seeded = await MasterOption.find({ category: 'PAYMENT_TERM', isActive: true })
      .sort({ createdAt: 1 })
      .lean();
    return seeded.map((o) => o.label);
  }
  return existing.map((o) => o.label);
};

export const createPaymentTerm = async (tenantModels, label, actor) => {
  const { MasterOption } = tenantModels;
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) throw new ApiError(400, 'Payment term is required');
  const existing = await MasterOption.findOne({
    category: 'PAYMENT_TERM',
    label: { $regex: `^${cleanLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
  }).lean();
  if (existing) return existing;
  return MasterOption.create({
    category: 'PAYMENT_TERM',
    label: cleanLabel,
    value: cleanLabel,
    createdBy: actor._id
  });
};

export const deleteProduct = async (tenantModels, productId) => {
  const { Product } = tenantModels;
  const product = await Product.findByIdAndDelete(productId);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }
  return product;
};

