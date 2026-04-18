import mongoose, { Document, Schema } from 'mongoose';

export interface IGroupMember {
  _id?: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId | null;
  displayName?: string;
  role: 'admin' | 'member';
  status: 'pending' | 'active';
  joinedAt: Date;
}

export interface IGroup extends Document {
  name: string;
  description?: string;
  emoji?: string;
  members: IGroupMember[];
  currency: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const MemberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    displayName: { type: String, trim: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    status: { type: String, enum: ['pending', 'active'], default: 'active' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const GroupSchema = new Schema<IGroup>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    emoji: { type: String, default: '💰' },
    members: [MemberSchema],
    currency: { type: String, required: true, default: 'EUR' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// Validate: active => userId required; pending => displayName required
GroupSchema.pre('save', function (next) {
  for (const m of this.members) {
    const mem = m as IGroupMember;
    const status = mem.status || (mem.userId ? 'active' : 'pending');
    if (status === 'active' && !mem.userId) {
      return next(new Error('Active member must have userId'));
    }
    if (status === 'pending' && (!mem.displayName || !String(mem.displayName).trim())) {
      return next(new Error('Pending member must have displayName'));
    }
  }
  next();
});

export default mongoose.model<IGroup>('Group', GroupSchema);
