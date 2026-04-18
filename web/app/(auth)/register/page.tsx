'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { YStack, XStack, Text, Input, Button, Spinner } from 'tamagui';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const effectiveToken =
    redirect?.startsWith('/invite/')
      ? redirect.replace(/^\/invite\//, '').split('?')[0]
      : searchParams.get('inviteToken');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [invitation, setInvitation] = useState<any>(null);
  const [pendingMemberId, setPendingMemberId] = useState<string | null>(null);

  useEffect(() => {
    if (!effectiveToken) return;
    fetch(`${API}/api/invitations/${effectiveToken}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) setInvitation(data);
      })
      .catch(() => {});
  }, [effectiveToken]);

  const pendingMembers = invitation?.pendingMembers || [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const body: any = { name, email, password };
      if (effectiveToken) body.inviteToken = effectiveToken;
      if (pendingMemberId) body.pendingMemberId = pendingMemberId;

      const res = await fetch(`${API}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Registration failed');
        setLoading(false);
        return;
      }

      if (data.groupId) {
        const signInRes = await signIn('credentials', {
          email,
          password,
          redirect: false,
        });
        if (signInRes?.ok) {
          router.push(`/groups/${data.groupId}`);
          return;
        }
      }

      router.push('/login?registered=1');
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  return (
    <YStack minHeight="100vh" ai="center" jc="center" bg="$splitpalPrimaryBg">
      <YStack
        bg="$splitpalCard"
        br="$5"
        p="$7"
        w="100%"
        maxWidth={420}
        style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}
        gap="$4"
      >
        <Text fontSize={26} fontWeight="bold" ta="center" col="$splitpalPrimary">
          💰 SplitPal
        </Text>
        <Text fontSize={20} fontWeight="600" col="$splitpalText">Create account</Text>

        {error && (
          <YStack bg="$splitpalDangerBg" br="$3" p="$3">
            <Text fontSize={14} col="$splitpalDanger">{error}</Text>
          </YStack>
        )}

        {pendingMembers.length > 0 && (
          <YStack gap="$2" bg="$splitpalPrimaryBg" br="$3" p="$3">
            <Text fontSize={14} fontWeight="600" col="$splitpalText">You are in this group as:</Text>
            {pendingMembers.map((pm: any) => (
              <XStack key={pm._id} ai="center" gap="$2">
                <input
                  type="radio"
                  name="pendingMember"
                  checked={pendingMemberId === pm._id}
                  onChange={() => setPendingMemberId(pm._id)}
                  style={{ accentColor: '#4F46E5', width: 16, height: 16 }}
                />
                <Text fontSize={14} col="$splitpalText">{pm.displayName}</Text>
              </XStack>
            ))}
            <Text fontSize={12} col="$splitpalSubtext">Choose your name to link your account to existing group history.</Text>
          </YStack>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <YStack gap="$4">
            <YStack gap="$1">
              <Text fontSize={14} fontWeight="500" col="$splitpalText">Name</Text>
              <Input
                value={name}
                onChangeText={setName}
                placeholder="Alice"
                bc="$splitpalBorder"
                col="$splitpalText"
                bg="$splitpalCard"
                br="$3"
                h={44}
                px="$3"
              />
            </YStack>

            <YStack gap="$1">
              <Text fontSize={14} fontWeight="500" col="$splitpalText">Email</Text>
              <Input
                value={email}
                onChangeText={setEmail}
                placeholder="alice@example.com"
                autoComplete="email"
                keyboardType="email-address"
                bc="$splitpalBorder"
                col="$splitpalText"
                bg="$splitpalCard"
                br="$3"
                h={44}
                px="$3"
              />
            </YStack>

            <YStack gap="$1">
              <Text fontSize={14} fontWeight="500" col="$splitpalText">Password</Text>
              <Input
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry
                bc="$splitpalBorder"
                col="$splitpalText"
                bg="$splitpalCard"
                br="$3"
                h={44}
                px="$3"
              />
            </YStack>

            <Button
              tag="button"
              type="submit"
              disabled={loading}
              bg="$splitpalPrimary"
              br="$3"
              h={44}
              pressStyle={{ opacity: 0.85 }}
            >
              {loading ? (
                <Spinner size="small" color="white" />
              ) : (
                <Text col="white" fontWeight="600">Create account</Text>
              )}
            </Button>
          </YStack>
        </form>

        <XStack jc="center" gap="$1">
          <Text fontSize={14} col="$splitpalSubtext">Already have an account?</Text>
          <Link href="/login" style={{ textDecoration: 'none' }}>
            <Text fontSize={14} col="$splitpalPrimary" fontWeight="500">Sign in</Text>
          </Link>
        </XStack>
      </YStack>
    </YStack>
  );
}
