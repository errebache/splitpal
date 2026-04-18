'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { YStack, XStack, Text, Input, Button, Spinner } from 'tamagui';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const result = await signIn('credentials', { email, password, redirect: false });

    if (result?.error) {
      setError('Invalid email or password');
      setLoading(false);
    } else {
      router.push('/dashboard');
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
        <Text fontSize={20} fontWeight="600" col="$splitpalText">Sign in</Text>

        {error && (
          <YStack bg="$splitpalDangerBg" br="$3" p="$3">
            <Text fontSize={14} col="$splitpalDanger">{error}</Text>
          </YStack>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <YStack gap="$4">
            <YStack gap="$1">
              <Text fontSize={14} fontWeight="500" col="$splitpalText">Email</Text>
              <Input
                id="email"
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
                id="password"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry
                autoComplete="current-password"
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
                <Text col="white" fontWeight="600">Sign in</Text>
              )}
            </Button>
          </YStack>
        </form>

        <XStack jc="center" gap="$1">
          <Text fontSize={14} col="$splitpalSubtext">No account?</Text>
          <Link href="/register" style={{ textDecoration: 'none' }}>
            <Text fontSize={14} col="$splitpalPrimary" fontWeight="500">Register</Text>
          </Link>
        </XStack>
      </YStack>
    </YStack>
  );
}
