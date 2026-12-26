import { ApiError } from '../utils/ApiError.js';

export const listLabels = async (tenantModels, query = {}) => {
  const { CustomLabel } = tenantModels;
  const filter = {};
  if (query.includeInactive !== 'true') {
    filter.isActive = true;
  }
  if (query.scope) {
    const scope = String(query.scope).toUpperCase();
    if (scope === 'CONTACT') {
      filter.$or = [
        { scope: { $in: ['CONTACT', 'ALL'] } },
        { scope: { $exists: false } },
        { scope: null }
      ];
    } else if (scope !== 'ALL') {
      filter.scope = { $in: [scope, 'ALL'] };
    }
  }
  return CustomLabel.find(filter).sort({ name: 1 }).lean();
};

export const createLabel = async (tenantModels, payload, actor) => {
  const { CustomLabel } = tenantModels;
  return CustomLabel.create({
    ...payload,
    createdBy: actor._id
  });
};

export const updateLabel = async (tenantModels, labelId, payload) => {
  const { CustomLabel } = tenantModels;
  const label = await CustomLabel.findByIdAndUpdate(
    labelId,
    { $set: payload },
    { new: true, runValidators: true }
  );
  if (!label) {
    throw new ApiError(404, 'Custom label not found');
  }
  return label;
};

export const deleteLabel = async (tenantModels, labelId) => {
  const { CustomLabel, Lead, Customer } = tenantModels;
  const label = await CustomLabel.findByIdAndDelete(labelId);
  if (!label) {
    throw new ApiError(404, 'Custom label not found');
  }

  // Clean up label references from leads and customers
  await Promise.all([
    Lead.updateMany({ labelIds: labelId }, { $pull: { labelIds: labelId } }),
    Customer.updateMany({ labelIds: labelId }, { $pull: { labelIds: labelId } })
  ]);

  return label;
};

