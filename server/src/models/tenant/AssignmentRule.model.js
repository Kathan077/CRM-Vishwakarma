import mongoose from 'mongoose';

export const assignmentRuleSchema = new mongoose.Schema(
  {
    state: { type: String, required: true, trim: true },
    // Empty city acts as a state-wide fallback rule
    city: { type: String, trim: true, default: '' },
    // Primary representative ID (first selected employee) kept for backward compatibility
    assignedTo: { type: mongoose.Schema.Types.ObjectId, required: true },
    // Equal-priority pool of assigned employees for this territory
    assignedToIds: [{ type: mongoose.Schema.Types.ObjectId }],
    priority: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

assignmentRuleSchema.index({ state: 1, city: 1, isActive: 1 });
assignmentRuleSchema.index({ assignedToIds: 1 });

