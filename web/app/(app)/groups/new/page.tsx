'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { YStack, XStack, Text, Input, Button, Spinner, ScrollView } from 'tamagui';

const EMOJIS = ['💰', '✈️', '🍕', '🏠', '🎉', '🚗', '🏖️', '🎮', '🛒', '🏃'];
const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'MAD'];

export default function NewGroupPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [emoji, setEmoji] = useState('💰');
  const [currency, setCurrency] = useState('EUR');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const token = (session as any)?.accessToken;
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/groups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name, description, emoji, currency }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to create group'); setLoading(false); return; }
      router.push(`/groups/${data._id}`);
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  return (
    <YStack minHeight="100vh" bg="$splitpalBg">
      <XStack bg="$splitpalCard" px="$5" py="$4" ai="center" gap="$3" bbw={1} bbc="$splitpalBorder">
        <Link href="/dashboard" style={{ textDecoration: 'none' }}>
          <Text fontSize={20} col="$splitpalSubtext">←</Text>
        </Link>
        <Text fontSize={17} fontWeight="600" col="$splitpalText">New Group</Text>
      </XStack>

      <ScrollView>
        <YStack maxWidth={560} w="100%" px="$5" py="$5" mx="auto">
          <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$5" gap="$4">
            {error && (
              <YStack bg="$splitpalDangerBg" br="$3" p="$3">
                <Text fontSize={13} col="$splitpalDanger">{error}</Text>
              </YStack>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
              <YStack gap="$4">
                {/* Emoji picker */}
                <YStack gap="$2">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Icon</Text>
                  <XStack flexWrap="wrap" gap="$2">
                    {EMOJIS.map((e) => (
                      <YStack
                        key={e}
                        p="$2"
                        br="$3"
                        bg={emoji === e ? '$splitpalPrimaryBg' : '$splitpalBg'}
                        bw={2}
                        bc={emoji === e ? '$splitpalPrimary' : 'transparent'}
                        onPress={() => setEmoji(e)}
                        pressStyle={{ opacity: 0.7 }}
                      >
                        <Text fontSize={26}>{e}</Text>
                      </YStack>
                    ))}
                  </XStack>
                </YStack>

                {/* Name */}
                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Group name *</Text>
                  <Input
                    value={name}
                    onChangeText={setName}
                    placeholder="Weekend trip, Flatmates..."
                    bg="$splitpalBg"
                    bc="$splitpalBorder"
                    br="$3"
                    h={44}
                    px="$3"
                  />
                </YStack>

                {/* Description */}
                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Description</Text>
                  <Input
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Optional"
                    bg="$splitpalBg"
                    bc="$splitpalBorder"
                    br="$3"
                    h={44}
                    px="$3"
                  />
                </YStack>

                {/* Currency */}
                <YStack gap="$2">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Currency</Text>
                  <XStack flexWrap="wrap" gap="$2">
                    {CURRENCIES.map((c) => (
                      <YStack
                        key={c}
                        py="$2"
                        px="$4"
                        br="$8"
                        bg={currency === c ? '$splitpalPrimary' : '$splitpalCard'}
                        bw={1}
                        bc={currency === c ? '$splitpalPrimary' : '$splitpalBorder'}
                        onPress={() => setCurrency(c)}
                        pressStyle={{ opacity: 0.7 }}
                      >
                        <Text fontWeight="600" col={currency === c ? 'white' : '$splitpalText'}>
                          {c}
                        </Text>
                      </YStack>
                    ))}
                  </XStack>
                </YStack>

                <Button
                  tag="button"
                  type="submit"
                  disabled={loading}
                  bg="$splitpalPrimary"
                  br="$3"
                  h={48}
                  mt="$2"
                  pressStyle={{ opacity: 0.85 }}
                >
                  {loading ? <Spinner size="small" color="white" /> : <Text col="white" fontWeight="600" fontSize={15}>Create Group</Text>}
                </Button>
              </YStack>
            </form>
          </YStack>
        </YStack>
      </ScrollView>
    </YStack>
  );
}
