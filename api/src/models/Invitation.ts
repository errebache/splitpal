import mongoose, { Document, Schema } from 'mongoose';

export interface IInvitation extends Document {
  groupId: mongoose.Types.ObjectId;
  invitedBy: mongoose.Types.ObjectId;
  email?: string;
  phone?: string;
  token: string;
  status: 'pending' | 'accepted' | 'expired';
  expiresAt: Date;
  pendingMemberId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
}

const InvitationSchema = new Schema<IInvitation>(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    token: { type: String, required: true, unique: true },
    status: { type: String, enum: ['pending', 'accepted', 'expired'], default: 'pending' },
    expiresAt: { type: Date, required: true },
    pendingMemberId: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true }
);

export default mongoose.model<IInvitation>('Invitation', InvitationSchema);
