import mongoose from 'mongoose';
import { COUNTER_KEYS } from '../../config/constants.js';

export const counterSchema = new mongoose.Schema({
  key: {
    type: String,
    enum: Object.values(COUNTER_KEYS),
    required: true,
    unique: true
  },
  seq: { type: Number, default: 0 }
});

