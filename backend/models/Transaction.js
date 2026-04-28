/**
 * Transaction Model
 * Stores parsed financial transactions
 */

import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    date: { type: Date, required: true },
    description: { type: String, required: true },
    amount: { type: Number, required: true },
    category: { type: String, required: true },
    type: { type: String, enum: ["credit", "debit"], required: true },
    month: { type: String, index: true }, 
    dayOfWeek: { type: String },
    isWeekend: { type: Boolean, default: false },
  },
  { timestamps: true }
);

transactionSchema.index({ userId: 1, month: 1 });
transactionSchema.index({ userId: 1, category: 1 });

export default mongoose.models.Transaction ||
  mongoose.model("Transaction", transactionSchema);
