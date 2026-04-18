import mongoose, { Document, Schema } from 'mongoose';

export interface IUserPreferences {
  language: 'fr' | 'en';
  darkMode: boolean;
  notifications: boolean;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  avatar?: string;
  nickname?: string;
  googleId?: string;
  preferences: IUserPreferences;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String },
    avatar: { type: String },
    nickname: { type: String, trim: true },
    googleId: { type: String },
    preferences: {
      language: { type: String, enum: ['fr', 'en'], default: 'en' },
      darkMode: { type: Boolean, default: false },
      notifications: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export default mongoose.model<IUser>('User', UserSchema);
