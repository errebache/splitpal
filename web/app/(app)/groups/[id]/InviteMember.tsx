'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { YStack, XStack, Text, Input, Button, Spinner } from 'tamagui';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default function InviteMember({ groupId, token, group, currentUserId }: { groupId: string; token: string; group?: any; currentUserId?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingName, setPendingName] = useState('');
  const [pendingLoading, setPendingLoading] = useState(false);
  const [pendingError, setPendingError] = useState('');

  async function handleAddPending(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingName.trim()) return;
    setPendingLoading(true);
    setPendingError('');
    try {
      const res = await fetch(`${API}/api/groups/${groupId}/members/pending`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ displayName: pendingName.trim() }),
      });
      let data: any = {};
      try {
        data = await res.json();
      } catch {
        setPendingError(res.status === 404 ? 'Route not found' : `Error ${res.status}`);
        return;
      }
      if (!res.ok) {
        setPendingError(data.error || 'Failed to add');
      } else {
        setPendingName('');
        setSuccess('Pending member added');
        router.refresh();
      }
    } catch (err: any) {
      setPendingError(err?.message || 'Network error');
    } finally {
      setPendingLoading(false);
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(''); setSuccess(''); setInviteLink('');
    try {
      const body = mode === 'email' ? { groupId, email: value } : { groupId, phone: value };
      const res = await fetch(`${API}/api/invitations/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to invite');
      } else {
        setSuccess(data.message);
        if (data.inviteLink) setInviteLink(data.inviteLink);
        setValue('');
        router.refresh();
      }
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  const showPendingSection = !!group?.members?.some(
    (m: any) => m.role === 'admin' && m.userId?._id?.toString() === currentUserId
  );

  return (
    <YStack mt="$2" gap="$2">
      {showPendingSection ? (
        <YStack gap="$1" pb="$3" bbw={1} bbc="$splitpalBorder">
          <Text fontSize={13} fontWeight="600" col="$splitpalText">Add pending member</Text>
          <Text fontSize={12} col="$splitpalSubtext">Add someone before they have an account. They can claim this name when signing up via invitation.</Text>
          <form onSubmit={handleAddPending}>
            <XStack gap="$2" mt="$1">
              <Input
                value={pendingName}
                onChangeText={setPendingName}
                placeholder="Name (ex: Jean)"
                bg="$splitpalCard"
                bc="$splitpalBorder"
                br="$3"
                h={36}
                px="$3"
                f={1}
              />
              <Button tag="button" type="submit" disabled={pendingLoading || !pendingName.trim()} bg="$splitpalPrimary" br="$3" h={36} px="$3" pressStyle={{ opacity: 0.85 }}>
                {pendingLoading ? <Spinner size="small" color="white" /> : <Text col="white" fontSize={12} fontWeight="600">Add</Text>}
              </Button>
            </XStack>
          </form>
          {pendingError ? <Text fontSize={12} col="$splitpalDanger">{pendingError}</Text> : null}
        </YStack>
      ) : null}

      <XStack gap="$2" pt={showPendingSection ? '$2' : '$0'}>
        {(['email', 'phone'] as const).map((m) => (
          <Button
            key={m}
            onPress={() => { setMode(m); setValue(''); setError(''); setSuccess(''); setInviteLink(''); }}
            bg={mode === m ? '$splitpalPrimary' : '$splitpalBg'}
            br="$3"
            h={32}
            px="$3"
            pressStyle={{ opacity: 0.85 }}
          >
            <Text col={mode === m ? 'white' : '$splitpalSubtext'} fontSize={12} fontWeight="600">
              {m === 'email' ? '📧 Email' : '📱 SMS'}
            </Text>
          </Button>
        ))}
      </XStack>

      <form onSubmit={handleInvite}>
        <XStack gap="$2">
          <Input
            value={value}
            onChangeText={setValue}
            placeholder={mode === 'email' ? 'friend@example.com' : '+33612345678'}
            keyboardType={mode === 'email' ? 'email-address' : 'phone-pad'}
            autoComplete={mode === 'email' ? 'email' : 'tel'}
            f={1}
            bg="$splitpalCard"
            bc="$splitpalBorder"
            br="$3"
            h={40}
            px="$3"
          />
          <Button
            tag="button"
            type="submit"
            disabled={loading}
            bg="$splitpalPrimary"
            br="$3"
            h={40}
            px="$4"
            pressStyle={{ opacity: 0.85 }}
          >
            {loading ? <Spinner size="small" color="white" /> : <Text col="white" fontSize={13} fontWeight="600">Invite</Text>}
          </Button>
        </XStack>
      </form>

      {error ? (
        <YStack bg="$splitpalDangerBg" br="$2" p="$2">
          <Text fontSize={12} col="$splitpalDanger">{error}</Text>
        </YStack>
      ) : null}
      {success ? (
        <YStack gap="$1">
          <Text fontSize={12} col="$splitpalSuccess">{success}</Text>
          {inviteLink ? (
            <XStack ai="center" gap="$2" bg="$splitpalBg" br="$2" p="$2">
              <Text fontSize={12} col="$splitpalSubtext" f={1} numberOfLines={1}>{inviteLink}</Text>
              <Button
                chromeless
                onPress={() => { navigator.clipboard.writeText(inviteLink); setSuccess('Copied!'); }}
                h={24}
                px="$2"
              >
                <Text fontSize={12} col="$splitpalPrimary" fontWeight="500">Copy</Text>
              </Button>
            </XStack>
          ) : null}
        </YStack>
      ) : null}
    </YStack>
  );
}
