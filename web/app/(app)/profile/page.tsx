'use client';

import { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  nickname?: string;
  avatar?: string;
  googleId?: string;
  preferences: {
    language: 'fr' | 'en';
    darkMode: boolean;
    notifications: boolean;
  };
}

function applyDarkMode(enabled: boolean) {
  if (enabled) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  localStorage.setItem('darkMode', String(enabled));
}

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [language, setLanguage] = useState<'fr' | 'en'>('en');
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [infoMsg, setInfoMsg] = useState('');
  const [infoErr, setInfoErr] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const token = (session as any)?.accessToken as string | undefined;
  const isOAuth = !!profile?.googleId;

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status]);

  useEffect(() => {
    if (status !== 'authenticated' || !token) return;
    fetch(`${API}/api/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data: UserProfile) => {
        setProfile(data);
        setName(data.name);
        setNickname(data.nickname || '');
        setLanguage(data.preferences?.language || 'en');
        setDarkMode(data.preferences?.darkMode || false);
        setNotifications(data.preferences?.notifications ?? true);
        // Apply dark mode from DB (overrides localStorage on load)
        applyDarkMode(data.preferences?.darkMode || false);
      });
  }, [status, token]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setInfoMsg('');
    setInfoErr('');
    try {
      const res = await fetch(`${API}/api/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name,
          nickname,
          preferences: { language, darkMode, notifications },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInfoErr(data.error || 'Failed to save');
      } else {
        setProfile(data);
        setInfoMsg('Profile saved successfully');
        applyDarkMode(darkMode);
      }
    } catch {
      setInfoErr('Network error');
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    setPwdMsg('');
    setPwdErr('');
    try {
      const res = await fetch(`${API}/api/profile/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdErr(data.error || 'Failed to change password');
      } else {
        setPwdMsg('Password changed. Please sign in again.');
        setCurrentPassword('');
        setNewPassword('');
        setTimeout(() => signOut({ callbackUrl: '/login' }), 2000);
      }
    } catch {
      setPwdErr('Network error');
    } finally {
      setSavingPwd(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await fetch(`${API}/api/profile`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      await signOut({ callbackUrl: '/login' });
    } catch {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  }

  function toggleDarkMode(value: boolean) {
    setDarkMode(value);
    applyDarkMode(value);
  }

  if (status === 'loading' || !profile) {
    return (
      <main className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <p className="text-gray-400">Loading profile...</p>
      </main>
    );
  }

  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-12">
      {/* Nav */}
      <nav className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex items-center gap-3">
        <Link href="/dashboard" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-lg">
          &larr;
        </Link>
        <h1 className="font-semibold text-gray-800 dark:text-gray-100">Profile</h1>
      </nav>

      <div className="max-w-xl mx-auto p-6 space-y-6">

        {/* Avatar + name */}
        <div className="flex items-center gap-4">
          {profile.avatar ? (
            <img src={profile.avatar} alt="avatar" className="w-16 h-16 rounded-full object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xl font-bold">
              {initials}
            </div>
          )}
          <div>
            <p className="font-semibold text-gray-800 dark:text-gray-100">{profile.name}</p>
            <p className="text-sm text-gray-400">{profile.email}</p>
          </div>
        </div>

        {/* Personal info form */}
        <form onSubmit={saveProfile} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
          <h2 className="font-semibold text-gray-800 dark:text-gray-100">Personal information</h2>

          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Full name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Nickname (shown in groups)</label>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Email</label>
            <input
              value={profile.email}
              readOnly
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-400 cursor-not-allowed"
            />
            {isOAuth && <p className="text-xs text-gray-400 mt-1">Signed in with Google — email cannot be changed.</p>}
          </div>

          {/* Preferences */}
          <div className="border-t border-gray-100 dark:border-gray-700 pt-4 space-y-3">
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200">Preferences</h3>

            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-300">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'fr' | 'en')}
                className="text-sm border border-gray-300 dark:border-gray-600 rounded-lg px-2 py-1 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100"
              >
                <option value="en">English</option>
                <option value="fr">Français</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-300">Dark mode</span>
              <button
                type="button"
                onClick={() => toggleDarkMode(!darkMode)}
                className={`relative w-10 h-6 rounded-full transition-colors ${darkMode ? 'bg-indigo-600' : 'bg-gray-300'}`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${darkMode ? 'translate-x-4' : 'translate-x-0'}`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-300">Notifications</span>
              <button
                type="button"
                onClick={() => setNotifications(!notifications)}
                className={`relative w-10 h-6 rounded-full transition-colors ${notifications ? 'bg-indigo-600' : 'bg-gray-300'}`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${notifications ? 'translate-x-4' : 'translate-x-0'}`}
                />
              </button>
            </div>
          </div>

          {infoErr && <p className="text-xs text-red-500">{infoErr}</p>}
          {infoMsg && <p className="text-xs text-green-600">{infoMsg}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>

        {/* Change password — only for email accounts */}
        {!isOAuth && (
          <form onSubmit={changePassword} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
            <h2 className="font-semibold text-gray-800 dark:text-gray-100">Change password</h2>

            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Current password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">New password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {pwdErr && <p className="text-xs text-red-500">{pwdErr}</p>}
            {pwdMsg && <p className="text-xs text-green-600">{pwdMsg}</p>}

            <button
              type="submit"
              disabled={savingPwd}
              className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition"
            >
              {savingPwd ? 'Updating...' : 'Update password'}
            </button>
          </form>
        )}

        {/* Account actions */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-3">
          <h2 className="font-semibold text-gray-800 dark:text-gray-100">Account</h2>

          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="w-full py-2 border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          >
            Sign out
          </button>

          <button
            onClick={() => setShowDeleteModal(true)}
            className="w-full py-2 border border-red-300 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 transition"
          >
            Delete account
          </button>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 max-w-sm w-full shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100">Delete account?</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              This will remove you from all groups. Your expenses will remain but display as "Utilisateur supprime". This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
                className="flex-1 py-2 border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={deleteAccount}
                disabled={deleting}
                className="flex-1 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
