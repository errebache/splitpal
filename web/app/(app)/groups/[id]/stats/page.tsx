'use client';

import { useEffect, useState, use } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { YStack, XStack, Text, Spinner } from 'tamagui';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid,
} from 'recharts';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const CATEGORY_ICONS: Record<string, string> = { food: '🍕', transport: '🚗', lodging: '🏠', entertainment: '🎉', other: '💸' };
const PIE_COLORS = ['#4F46E5', '#7C3AED', '#DB2777', '#D97706', '#059669'];

interface Stats {
  totalSpent: number; expenseCount: number; averageExpense: number;
  byCategory: { category: string; total: number; count: number }[];
  byMember: { userId: string; name: string; totalPaid: number; totalOwed: number; balance: number }[];
  byMonth: { month: string; total: number }[];
  topSpender: { userId: string; name: string; amount: number } | null;
}

export default function StatsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: groupId } = use(params);
  const { data: session, status } = useSession();
  const router = useRouter();

  const [stats, setStats] = useState<Stats | null>(null);
  const [groupName, setGroupName] = useState('');
  const [currency, setCurrency] = useState('EUR');
  const [loading, setLoading] = useState(true);

  const token = (session as any)?.accessToken as string | undefined;

  useEffect(() => { if (status === 'unauthenticated') router.push('/login'); }, [status]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      fetch(`${API}/api/groups/${groupId}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()),
      fetch(`${API}/api/groups/${groupId}/stats`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()),
    ]).then(([group, statsData]) => {
      setGroupName(group.name || '');
      setCurrency(group.currency || 'EUR');
      setStats(statsData);
    }).finally(() => setLoading(false));
  }, [token, groupId]);

  if (loading || !stats) {
    return <YStack minHeight="100vh" bg="$splitpalBg" ai="center" jc="center"><Spinner size="large" color="$splitpalPrimary" /></YStack>;
  }

  const pieData = stats.byCategory.map((c) => ({
    name: `${CATEGORY_ICONS[c.category] || '💸'} ${c.category}`, value: c.total,
  }));

  return (
    <YStack minHeight="100vh" bg="$splitpalBg">
      <XStack bg="$splitpalCard" px="$5" py="$4" ai="center" gap="$3" bbw={1} bbc="$splitpalBorder">
        <Link href={`/groups/${groupId}`} style={{ textDecoration: 'none' }}>
          <Text fontSize={20} col="$splitpalSubtext">←</Text>
        </Link>
        <Text fontSize={17} fontWeight="600" col="$splitpalText">Statistics — {groupName}</Text>
      </XStack>

      <YStack maxWidth={768} w="100%" px="$5" py="$5" gap="$4" mx="auto">

        {/* Summary cards */}
        <XStack gap="$3">
          {[
            { label: 'Total spent', value: `${stats.totalSpent.toFixed(2)} ${currency}` },
            { label: 'Expenses', value: String(stats.expenseCount) },
            { label: 'Average', value: `${stats.averageExpense.toFixed(2)} ${currency}` },
          ].map(({ label, value }) => (
            <YStack key={label} f={1} bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" ai="center" gap="$1">
              <Text fontSize={20} fontWeight="bold" col="$splitpalPrimary" ta="center">{value}</Text>
              <Text fontSize={12} col="$splitpalSubtext" ta="center">{label}</Text>
            </YStack>
          ))}
        </XStack>

        {/* Top spender */}
        {stats.topSpender && stats.topSpender.amount > 0 && (
          <XStack bg="$splitpalPrimaryBg" br="$4" bw={1} bc="$splitpalPrimary" p="$4" ai="center" gap="$3">
            <Text fontSize={24}>🏆</Text>
            <YStack gap="$0.5">
              <Text fontSize={14} fontWeight="600" col="$splitpalPrimary">Top spender: {stats.topSpender.name}</Text>
              <Text fontSize={12} col="$splitpalSubtext">Paid {stats.topSpender.amount.toFixed(2)} {currency} total</Text>
            </YStack>
          </XStack>
        )}

        {/* Pie chart */}
        {pieData.length > 0 && (
          <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$3">
            <Text fontSize={15} fontWeight="600" col="$splitpalText">Expenses by category</Text>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} dataKey="value"
                  label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`} labelLine={false}>
                  {pieData.map((_, index) => <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(value) => [`${Number(value).toFixed(2)} ${currency}`, 'Total']} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
            <YStack gap="$2">
              {stats.byCategory.map((c, i) => (
                <XStack key={c.category} ai="center" jc="space-between">
                  <XStack ai="center" gap="$2">
                    <YStack w={12} h={12} br="$10" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <Text fontSize={13} col="$splitpalText" style={{ textTransform: 'capitalize' }}>
                      {CATEGORY_ICONS[c.category]} {c.category}
                    </Text>
                    <Text fontSize={12} col="$splitpalSubtext">({c.count})</Text>
                  </XStack>
                  <Text fontSize={13} fontWeight="600" col="$splitpalText">{c.total.toFixed(2)} {currency}</Text>
                </XStack>
              ))}
            </YStack>
          </YStack>
        )}

        {/* Line chart */}
        <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$3">
          <Text fontSize={15} fontWeight="600" col="$splitpalText">Spending over time (last 6 months)</Text>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={stats.byMonth} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9CA3AF' }} />
              <YAxis tick={{ fontSize: 11, fill: '#9CA3AF' }} />
              <Tooltip formatter={(value) => [`${Number(value).toFixed(2)} ${currency}`, 'Spent']} />
              <Line type="monotone" dataKey="total" stroke="#4F46E5" strokeWidth={2} dot={{ fill: '#4F46E5', r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </YStack>

        {/* By member table */}
        {stats.byMember.length > 0 && (
          <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$3">
            <Text fontSize={15} fontWeight="600" col="$splitpalText">By member</Text>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #F3F4F6' }}>
                    {['Member', 'Paid', 'Owes', 'Balance'].map((h, i) => (
                      <th key={h} style={{ paddingBottom: 8, fontWeight: 500, color: '#9CA3AF', fontSize: 12, textAlign: i === 0 ? 'left' : 'right' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stats.byMember.map((m) => (
                    <tr key={m.userId} style={{ borderBottom: '1px solid #F9FAFB' }}>
                      <td style={{ padding: '10px 0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#EEF2FF', color: '#4F46E5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>
                            {m.name?.[0]?.toUpperCase()}
                          </div>
                          <span style={{ color: '#1F2937', fontWeight: 500 }}>{m.name}</span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', color: '#6B7280', padding: '10px 0' }}>{m.totalPaid.toFixed(2)} {currency}</td>
                      <td style={{ textAlign: 'right', color: '#6B7280', padding: '10px 0' }}>{m.totalOwed.toFixed(2)} {currency}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, padding: '10px 0', color: m.balance > 0 ? '#10B981' : m.balance < 0 ? '#EF4444' : '#9CA3AF' }}>
                        {m.balance > 0 ? '+' : ''}{m.balance.toFixed(2)} {currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Text fontSize={12} col="$splitpalSubtext">
              Balance = Paid − Owes. Positive: others owe this person. Negative: this person owes others.
            </Text>
          </YStack>
        )}

        {stats.expenseCount === 0 && (
          <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$10" ai="center" gap="$3">
            <Text fontSize={40}>📊</Text>
            <Text fontSize={16} fontWeight="600" col="$splitpalText">No expenses yet</Text>
            <Text fontSize={14} col="$splitpalSubtext">Add expenses to see statistics.</Text>
          </YStack>
        )}
      </YStack>
    </YStack>
  );
}
