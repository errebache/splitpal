'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { YStack, XStack, Text, Button, Spinner } from 'tamagui';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const token = (session as any)?.accessToken as string | undefined;
  const initials = session?.user?.name
    ?.split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status]);

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/api/groups`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setGroups(data); })
      .finally(() => setLoading(false));
  }, [token]);

  if (status === 'loading' || loading) {
    return (
      <YStack minHeight="100vh" bg="$splitpalBg" ai="center" jc="center">
        <Spinner size="large" color="$splitpalPrimary" />
      </YStack>
    );
  }

  return (
    <YStack minHeight="100vh" bg="$splitpalBg">
      {/* Nav */}
      <XStack bg="$splitpalCard" px="$5" py="$4" ai="center" jc="space-between" bbw={1} bbc="$splitpalBorder">
        <Text fontSize={20} fontWeight="bold" col="$splitpalPrimary">💰 SplitPal</Text>
        <Link href="/profile" style={{ textDecoration: 'none' }}>
          <XStack ai="center" gap="$2">
            <YStack
              w={32} h={32} br="$10"
              bg="$splitpalPrimaryBg"
              ai="center" jc="center"
            >
              <Text fontSize={12} fontWeight="bold" col="$splitpalPrimary">{initials}</Text>
            </YStack>
            <Text fontSize={14} col="$splitpalSubtext">{session?.user?.name}</Text>
          </XStack>
        </Link>
      </XStack>

      <YStack maxWidth={768} w="100%" px="$5" py="$5" gap="$4" mx="auto">
        <XStack ai="center" jc="space-between">
          <Text fontSize={22} fontWeight="bold" col="$splitpalText">My Groups</Text>
          <Link href="/groups/new" style={{ textDecoration: 'none' }}>
            <Button bg="$splitpalPrimary" br="$3" h={38} px="$4" pressStyle={{ opacity: 0.85 }}>
              <Text col="white" fontWeight="600" fontSize={14}>+ New Group</Text>
            </Button>
          </Link>
        </XStack>

        {groups.length === 0 ? (
          <YStack bg="$splitpalCard" br="$5" bw={1} bc="$splitpalBorder" p="$8" ai="center" gap="$3">
            <Text fontSize={40}>💸</Text>
            <Text fontSize={17} fontWeight="600" col="$splitpalText">No groups yet</Text>
            <Text fontSize={14} col="$splitpalSubtext" ta="center">
              Create a group to start splitting expenses.
            </Text>
            <Link href="/groups/new" style={{ textDecoration: 'none' }}>
              <Button bg="$splitpalPrimary" br="$3" h={40} px="$5" mt="$2" pressStyle={{ opacity: 0.85 }}>
                <Text col="white" fontWeight="600" fontSize={14}>Create your first group</Text>
              </Button>
            </Link>
          </YStack>
        ) : (
          <YStack gap="$3">
            {groups.map((group: any) => (
              <Link key={group._id} href={`/groups/${group._id}`} style={{ textDecoration: 'none' }}>
                <XStack
                  bg="$splitpalCard"
                  br="$4"
                  bw={1}
                  bc="$splitpalBorder"
                  p="$4"
                  ai="center"
                  jc="space-between"
                  pressStyle={{ opacity: 0.85 }}
                  hoverStyle={{ bg: '$splitpalPrimaryBg' }}
                >
                  <XStack ai="center" gap="$3">
                    <Text fontSize={32}>{group.emoji}</Text>
                    <YStack gap="$1">
                      <Text fontSize={15} fontWeight="600" col="$splitpalText">{group.name}</Text>
                      <Text fontSize={13} col="$splitpalSubtext">
                        {group.members.length} member{group.members.length > 1 ? 's' : ''} · {group.currency}
                      </Text>
                    </YStack>
                  </XStack>
                  <Text fontSize={18} col="$splitpalSubtext">›</Text>
                </XStack>
              </Link>
            ))}
          </YStack>
        )}
      </YStack>
    </YStack>
  );
}
