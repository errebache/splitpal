'use client';

import { useEffect, useState, use } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { YStack, XStack, Text, Button, Spinner } from 'tamagui';
import InviteMember from './InviteMember';
import SettleButton from './SettleButton';
import ExpenseList from './ExpenseList';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

async function apiFetch(path: string, token: string) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return res.json();
}

export default function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: session, status } = useSession();
  const router = useRouter();

  const [group, setGroup] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const token = (session as any)?.accessToken as string | undefined;
  const currentUserId = (session?.user as any)?.id as string;

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      apiFetch(`/api/groups/${id}`, token),
      apiFetch(`/api/groups/${id}/transactions`, token),
      apiFetch(`/api/groups/${id}/settlements`, token),
    ]).then(([g, txs, stl]) => {
      if (!g) { router.push('/dashboard'); return; }
      setGroup(g);
      setTransactions(txs || []);
      setSettlements(stl || []);
    }).finally(() => setLoading(false));
  }, [token, id]);

  if (status === 'loading' || loading) {
    return (
      <YStack minHeight="100vh" bg="$splitpalBg" ai="center" jc="center">
        <Spinner size="large" color="$splitpalPrimary" />
      </YStack>
    );
  }

  if (!group) return null;

  return (
    <YStack minHeight="100vh" bg="$splitpalBg">
      {/* Nav */}
      <XStack bg="$splitpalCard" px="$5" py="$4" ai="center" gap="$3" bbw={1} bbc="$splitpalBorder">
        <Link href="/dashboard" style={{ textDecoration: 'none' }}>
          <Text fontSize={20} col="$splitpalSubtext">←</Text>
        </Link>
        <Text fontSize={26}>{group.emoji}</Text>
        <YStack f={1}>
          <Text fontSize={16} fontWeight="600" col="$splitpalText">{group.name}</Text>
          <Text fontSize={12} col="$splitpalSubtext">{group.currency} · {group.members.length} members</Text>
        </YStack>
        <Link href={`/groups/${id}/stats`} style={{ textDecoration: 'none' }}>
          <YStack br="$3" bw={1} bc="$splitpalPrimary" px="$3" py="$1">
            <Text fontSize={12} fontWeight="600" col="$splitpalPrimary">Statistics</Text>
          </YStack>
        </Link>
      </XStack>

      <YStack maxWidth={768} w="100%" px="$5" py="$5" gap="$4" mx="auto">

        {/* Balances */}
        {transactions.length > 0 && (
          <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$3">
            <Text fontSize={15} fontWeight="600" col="$splitpalText">Who owes what</Text>
            {transactions.map((t: any, i: number) => {
              const canSettle = t.fromIsUser !== false && t.toIsUser !== false;
              return (
                <XStack key={i} bg="$splitpalWarningBg" br="$3" p="$3" ai="center" jc="space-between">
                  <XStack ai="center" gap="$2">
                    <Text fontSize={14} fontWeight="600" col="$splitpalText">{t.fromName}</Text>
                    <Text fontSize={13} col="$splitpalSubtext">owes</Text>
                    <Text fontSize={14} fontWeight="600" col="$splitpalText">{t.toName}</Text>
                    {(t.fromIsUser === false || t.toIsUser === false) && (
                      <Text fontSize={11} col="$splitpalSubtext">(pending)</Text>
                    )}
                  </XStack>
                  <XStack ai="center" gap="$3">
                    <Text fontSize={14} fontWeight="700" col="$splitpalWarning">
                      {t.amount.toFixed(2)} {group.currency}
                    </Text>
                    {canSettle && (
                      <SettleButton
                        groupId={id}
                        token={token!}
                        from={t.from}
                        to={t.to}
                        amount={t.amount}
                        fromName={t.fromName}
                        toName={t.toName}
                        currency={group.currency}
                      />
                    )}
                  </XStack>
                </XStack>
              );
            })}
          </YStack>
        )}

        {transactions.length === 0 && (
          <YStack bg="$splitpalSuccessBg" br="$4" bw={1} bc="$splitpalSuccess" p="$3" ai="center">
            <Text fontSize={14} fontWeight="600" col="$splitpalSuccess">✅ All settled up!</Text>
          </YStack>
        )}

        {/* Members */}
        <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$3">
          <Text fontSize={15} fontWeight="600" col="$splitpalText">Members ({group.members.length})</Text>
          {group.members.map((m: any) => (
            <XStack key={m._id} ai="center" jc="space-between">
              <XStack ai="center" gap="$3">
                <YStack w={32} h={32} br="$10" bg="$splitpalPrimaryBg" ai="center" jc="center">
                  <Text fontSize={12} fontWeight="600" col="$splitpalPrimary">
                    {(m.userId?.name ?? m.displayName ?? '?')?.[0]?.toUpperCase()}
                  </Text>
                </YStack>
                <YStack gap="$0.5">
                  <Text fontSize={14} fontWeight="500" col="$splitpalText">
                    {m.userId?.name ?? m.displayName ?? '?'}
                    {m.status === 'pending' && (
                      <Text fontSize={11} col="$splitpalWarning" ml="$1">(pending)</Text>
                    )}
                  </Text>
                  {m.userId?.email && (
                    <Text fontSize={12} col="$splitpalSubtext">{m.userId.email}</Text>
                  )}
                </YStack>
              </XStack>
              <Text fontSize={12} col="$splitpalSubtext" style={{ textTransform: 'capitalize' }}>
                {m.status === 'pending' ? 'pending' : m.role}
              </Text>
            </XStack>
          ))}
          <InviteMember groupId={id} token={token!} group={group} currentUserId={currentUserId} />
        </YStack>

        {/* Expenses */}
        <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$3">
          <XStack ai="center" jc="space-between">
            <Text fontSize={15} fontWeight="600" col="$splitpalText">Expenses</Text>
            <Link href={`/groups/${id}/expenses/new`} style={{ textDecoration: 'none' }}>
              <Button bg="$splitpalPrimary" br="$3" h={34} px="$3" pressStyle={{ opacity: 0.85 }}>
                <Text col="white" fontSize={13} fontWeight="600">+ Add</Text>
              </Button>
            </Link>
          </XStack>
          <ExpenseList groupId={id} token={token!} currency={group.currency} currentUserId={currentUserId} />
        </YStack>

        {/* Settlement history */}
        {settlements.length > 0 && (
          <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$3">
            <Text fontSize={15} fontWeight="600" col="$splitpalText">Settlement history</Text>
            {settlements.map((s: any) => (
              <XStack key={s._id} bg="$splitpalSuccessBg" br="$3" p="$3" ai="center" jc="space-between">
                <Text fontSize={13} col="$splitpalText">
                  <Text fontWeight="600">{s.from.name}</Text>
                  {' paid '}
                  <Text fontWeight="600">{s.to.name}</Text>
                </Text>
                <Text fontSize={13} fontWeight="700" col="$splitpalSuccess">
                  {s.amount.toFixed(2)} {group.currency}
                </Text>
              </XStack>
            ))}
          </YStack>
        )}

      </YStack>
    </YStack>
  );
}
