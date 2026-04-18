'use client';

import { useEffect, useState, use } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { data: session, status } = useSession();
  const router = useRouter();

  const [invitation, setInvitation] = useState<any>(null);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  // Load invitation info
  useEffect(() => {
    fetch(`${API}/api/invitations/${token}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setInvitation(data);
      })
      .catch(() => setError('Failed to load invitation'));
  }, [token]);

  // Auto-join if already logged in
  useEffect(() => {
    if (status === 'authenticated' && invitation && !joined) {
      handleAccept();
    }
  }, [status, invitation]);

  async function handleAccept() {
    setJoining(true);
    try {
      const accessToken = (session as any)?.accessToken;
      const res = await fetch(`${API}/api/invitations/${token}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
      } else {
        setJoined(true);
        setTimeout(() => router.push(`/groups/${data.groupId}`), 1500);
      }
    } catch {
      setError('Failed to join group');
    } finally {
      setJoining(false);
    }
  }

  // Loading
  if (status === 'loading' || (!invitation && !error)) {
    return (
      <main className="min-h-screen bg-indigo-50 flex items-center justify-center">
        <p className="text-gray-500">Loading invitation...</p>
      </main>
    );
  }

  // Error (expired, used, not found)
  if (error) {
    return (
      <main className="min-h-screen bg-indigo-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-2xl shadow-md text-center max-w-sm w-full">
          <p className="text-4xl mb-3">⚠️</p>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Invitation invalide</h2>
          <p className="text-gray-500 mb-6">{error}</p>
          <Link href="/dashboard" className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm">
            Go to dashboard
          </Link>
        </div>
      </main>
    );
  }

  // Joined successfully
  if (joined) {
    return (
      <main className="min-h-screen bg-indigo-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-2xl shadow-md text-center max-w-sm w-full">
          <p className="text-4xl mb-3">✅</p>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Joined!</h2>
          <p className="text-gray-500">Redirecting to group...</p>
        </div>
      </main>
    );
  }

  const group = invitation?.groupId;

  // Not logged in → show group info + login/register options
  if (status === 'unauthenticated') {
    return (
      <main className="min-h-screen bg-indigo-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-2xl shadow-md max-w-sm w-full text-center">
          <p className="text-5xl mb-3">{group?.emoji || '💰'}</p>
          <h2 className="text-xl font-bold text-gray-800 mb-1">
            You're invited to join <span className="text-indigo-600">{group?.name}</span>
          </h2>
          <p className="text-sm text-gray-400 mb-6">
            Invited by {invitation?.invitedBy?.name} · {group?.currency}
          </p>

          <div className="space-y-3">
            <button
              onClick={() => signIn(undefined, { callbackUrl: `/invite/${token}` })}
              className="w-full py-2 px-4 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-medium"
            >
              Sign in to join
            </button>
            <Link
              href={`/register?redirect=${encodeURIComponent(`/invite/${token}`)}`}
              className="block w-full py-2 px-4 border border-indigo-600 text-indigo-600 rounded-lg hover:bg-indigo-50 transition font-medium text-sm"
            >
              Create account & join
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Logged in — joining in progress
  return (
    <main className="min-h-screen bg-indigo-50 flex items-center justify-center">
      <div className="bg-white p-8 rounded-2xl shadow-md text-center max-w-sm w-full">
        <p className="text-4xl mb-3">{group?.emoji || '💰'}</p>
        <h2 className="text-xl font-bold text-gray-800 mb-2">Joining {group?.name}...</h2>
        <p className="text-gray-400 text-sm">Please wait</p>
      </div>
    </main>
  );
}
