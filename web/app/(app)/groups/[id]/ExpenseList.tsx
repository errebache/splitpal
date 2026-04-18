'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { YStack, XStack, Text, Input, Spinner } from 'tamagui';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const CATEGORY_ICONS: Record<string, string> = {
  food: '🍕', transport: '🚗', lodging: '🏠', entertainment: '🎉', other: '💸',
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

interface Props {
  groupId: string;
  token: string;
  currency: string;
  currentUserId: string;
}

export default function ExpenseList({ groupId, token, currency, currentUserId }: Props) {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/groups/${groupId}/expenses?showArchived=true`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setExpenses(data); })
      .finally(() => setLoading(false));
  }, [groupId, token]);

  const archivedCount = expenses.filter((e) => e.archived).length;

  const filtered = expenses.filter((e) => {
    if (!showArchived && e.archived) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        e.title?.toLowerCase().includes(q) ||
        e.notes?.toLowerCase().includes(q) ||
        e.category?.toLowerCase().includes(q) ||
        e.paidBy?.name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function getMyShare(expense: any): number | undefined {
    return expense.participants?.find(
      (p: any) => (p.userId?._id ?? p.userId) === currentUserId
    )?.share;
  }

  if (loading) {
    return (
      <YStack ai="center" py="$4">
        <Spinner size="small" color="$splitpalSubtext" />
      </YStack>
    );
  }

  return (
    <YStack gap="$3">
      <Input
        value={search}
        onChangeText={setSearch}
        placeholder="Search by title, category, payer..."
        bg="$splitpalBg"
        bc="$splitpalBorder"
        br="$3"
        h={40}
        px="$3"
      />

      {archivedCount > 0 && (
        <XStack ai="center" gap="$2" onPress={() => setShowArchived((v) => !v)} pressStyle={{ opacity: 0.7 }}>
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            style={{ accentColor: '#4F46E5', width: 14, height: 14 }}
          />
          <Text fontSize={12} col="$splitpalSubtext">Show archived ({archivedCount})</Text>
        </XStack>
      )}

      {filtered.length === 0 ? (
        <Text fontSize={14} col="$splitpalSubtext" ta="center" py="$5">
          {search ? 'No expenses match your search.' : 'No expenses yet.'}
        </Text>
      ) : (
        <YStack gap="$2">
          {filtered.map((expense) => {
            const myShare = getMyShare(expense);
            return (
              <Link
                key={expense._id}
                href={`/groups/${groupId}/expenses/${expense._id}`}
                style={{ textDecoration: 'none' }}
              >
                <XStack
                  bg="$splitpalBg"
                  br="$3"
                  p="$3"
                  ai="center"
                  jc="space-between"
                  o={expense.archived ? 0.5 : 1}
                  hoverStyle={{ bg: '$splitpalPrimaryBg' }}
                  pressStyle={{ opacity: 0.85 }}
                >
                  <XStack ai="center" gap="$3">
                    <Text fontSize={24}>{CATEGORY_ICONS[expense.category] || '💸'}</Text>
                    <YStack gap="$0.5">
                      <Text
                        fontSize={14}
                        fontWeight="600"
                        col={expense.archived ? '$splitpalSubtext' : '$splitpalText'}
                        style={expense.archived ? { textDecorationLine: 'line-through' } : undefined}
                      >
                        {expense.title}
                      </Text>
                      <Text fontSize={12} col="$splitpalSubtext">
                        {expense.paidBy?.name || 'Unknown'} · {formatDate(expense.date)}
                      </Text>
                    </YStack>
                  </XStack>
                  <YStack ai="flex-end" gap="$0.5">
                    <Text fontSize={14} fontWeight="600" col="$splitpalText">
                      {expense.amount.toFixed(2)} {currency}
                    </Text>
                    {myShare !== undefined && (
                      <Text fontSize={12} col="$splitpalSubtext">My share: {myShare.toFixed(2)}</Text>
                    )}
                  </YStack>
                </XStack>
              </Link>
            );
          })}
        </YStack>
      )}
    </YStack>
  );
}
