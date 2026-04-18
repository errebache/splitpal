import mongoose, { Document, Schema } from 'mongoose';

export interface ISettlement extends Document {
  groupId: mongoose.Types.ObjectId;
  from: mongoose.Types.ObjectId;
  to: mongoose.Types.ObjectId;
  amount: number;
  settled: boolean;
  settledAt?: Date;
  createdAt: Date;
}

const SettlementSchema = new Schema<ISettlement>(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    from: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    settled: { type: Boolean, default: false },
    settledAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model<ISettlement>('Settlement', SettlementSchema);
