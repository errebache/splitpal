import mongoose, { Document, Schema } from 'mongoose';

export interface IParticipant {
  userId?: mongoose.Types.ObjectId | null;
  memberRef?: mongoose.Types.ObjectId | null; // _id of embedded group.members (pending)
  share: number;
}

export interface IExpense extends Document {
  groupId: mongoose.Types.ObjectId;
  title: string;
  amount: number;
  currency: string;
  paidBy: mongoose.Types.ObjectId;
  participants: IParticipant[];
  category?: string;
  notes?: string;
  archived: boolean;
  date: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'EUR' },
    paidBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    participants: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        memberRef: { type: Schema.Types.ObjectId, default: null },
        share: { type: Number, required: true, min: 0 },
      },
    ],
    category: {
      type: String,
      enum: ['food', 'transport', 'lodging', 'entertainment', 'other'],
      default: 'other',
    },
    notes: { type: String, trim: true },
    archived: { type: Boolean, default: false },
    date: { type: Date, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ExpenseSchema.pre('save', function (next) {
  for (const p of this.participants) {
    const part = p as IParticipant;
    if (!part.userId && !part.memberRef) {
      return next(new Error('Participant must have userId or memberRef'));
    }
  }
  next();
});

export default mongoose.model<IExpense>('Expense', ExpenseSchema);
