'use client';

import { useState, useEffect, use } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { YStack, XStack, Text, Input, Button, Spinner, ScrollView } from 'tamagui';

const CATEGORIES = [
  { value: 'food', label: '🍕 Food' },
  { value: 'transport', label: '🚗 Transport' },
  { value: 'lodging', label: '🏠 Lodging' },
  { value: 'entertainment', label: '🎉 Entertainment' },
  { value: 'other', label: '💸 Other' },
];

type Member = {
  _id: string;
  userId?: { _id: string; name: string; email?: string } | null;
  displayName?: string;
  status?: string;
  role: string;
};

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 14px', border: '1px solid #E5E7EB',
  borderRadius: 8, backgroundColor: '#fff', color: '#1F2937',
  fontSize: 14, outline: 'none', boxSizing: 'border-box',
};

export default function NewExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: groupId } = use(params);
  const { data: session } = useSession();
  const router = useRouter();

  const [group, setGroup] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [category, setCategory] = useState('other');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const token = (session as any)?.accessToken;
  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/api/groups/${groupId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((g) => {
        setGroup(g);
        const memberIds = g.members.map((m: Member) => m.userId?._id ?? m._id);
        setSelectedParticipants(memberIds);
        const activeMembers = g.members.filter((m: Member) => m.userId);
        const me = activeMembers.find((m: Member) => m.userId?.email === session?.user?.email);
        if (me?.userId?._id) setPaidBy(me.userId._id);
        else if (activeMembers.length > 0) setPaidBy(activeMembers[0].userId!._id);
      });
  }, [token, groupId, session?.user?.email]);

  function getMemberId(m: Member) {
    return m.userId?._id ?? m._id;
  }

  function toggleParticipant(id: string) {
    setSelectedParticipants((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (selectedParticipants.length === 0) { setError('Select at least one participant'); return; }

    const sharePerPerson = splitMode === 'equal' ? Math.round((parseFloat(amount) / selectedParticipants.length) * 100) / 100 : 0;
    const participants = selectedParticipants.map((id) => {
      const m = group.members.find((x: Member) => getMemberId(x) === id);
      const isPending = m?.status === 'pending' || !m?.userId;
      const share = splitMode === 'equal' ? sharePerPerson : parseFloat(customShares[id] || '0');
      return isPending ? { memberRef: id, share } : { userId: id, share };
    });

    if (splitMode === 'custom') {
      const total = participants.reduce((s, p) => s + ((p as any).share || 0), 0);
      const amt = parseFloat(amount);
      if (Math.abs(total - amt) > 0.01) {
        setError(`Custom shares must sum to ${amt} (currently ${total.toFixed(2)})`);
        return;
      }
    }

    setLoading(true);
    try {
      const res = await fetch(`${API}/api/groups/${groupId}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, amount: parseFloat(amount), paidBy, participants, category, notes, date, splitMode }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to add expense'); setLoading(false); return; }
      router.push(`/groups/${groupId}`);
    } catch {
      setError('Network error');
      setLoading(false);
    }
  }

  if (!group) {
    return <YStack minHeight="100vh" bg="$splitpalBg" ai="center" jc="center"><Spinner size="large" color="$splitpalPrimary" /></YStack>;
  }

  const perPersonShare = splitMode === 'equal' && selectedParticipants.length > 0 && amount
    ? (parseFloat(amount) / selectedParticipants.length).toFixed(2) : null;

  return (
    <YStack minHeight="100vh" bg="$splitpalBg">
      <XStack bg="$splitpalCard" px="$5" py="$4" ai="center" gap="$3" bbw={1} bbc="$splitpalBorder">
        <Link href={`/groups/${groupId}`} style={{ textDecoration: 'none' }}>
          <Text fontSize={20} col="$splitpalSubtext">←</Text>
        </Link>
        <Text fontSize={17} fontWeight="600" col="$splitpalText">Add Expense</Text>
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
                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Description *</Text>
                  <Input value={title} onChangeText={setTitle} placeholder="Dinner, Hotel, Train..." bg="$splitpalBg" bc="$splitpalBorder" br="$3" h={44} px="$3" />
                </YStack>

                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Amount ({group.currency}) *</Text>
                  <Input value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" bg="$splitpalBg" bc="$splitpalBorder" br="$3" h={44} px="$3" />
                </YStack>

                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Paid by *</Text>
                  <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} style={inputStyle}>
                    {group.members.filter((m: Member) => m.userId).map((m: Member) => (
                      <option key={m.userId!._id} value={m.userId!._id}>{m.userId!.name}</option>
                    ))}
                  </select>
                </YStack>

                <XStack gap="$3">
                  <YStack f={1} gap="$1">
                    <Text fontSize={14} fontWeight="600" col="$splitpalText">Category</Text>
                    <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
                      {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </YStack>
                  <YStack f={1} gap="$1">
                    <Text fontSize={14} fontWeight="600" col="$splitpalText">Date</Text>
                    <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
                  </YStack>
                </XStack>

                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Notes</Text>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Optional notes..."
                    style={{ ...inputStyle, resize: 'none' }}
                  />
                </YStack>

                {/* Split mode */}
                <YStack gap="$2">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Split</Text>
                  <XStack gap="$2">
                    {(['equal', 'custom'] as const).map((mode) => (
                      <Button
                        key={mode}
                        onPress={() => setSplitMode(mode)}
                        bg={splitMode === mode ? '$splitpalPrimary' : '$splitpalBg'}
                        br="$3"
                        h={36}
                        px="$4"
                        pressStyle={{ opacity: 0.85 }}
                      >
                        <Text col={splitMode === mode ? 'white' : '$splitpalSubtext'} fontSize={13} fontWeight="600">
                          {mode === 'equal' ? 'Equal' : 'Custom'}
                        </Text>
                      </Button>
                    ))}
                  </XStack>

                  <YStack gap="$1">
                    {group.members.map((m: Member) => {
                      const mid = getMemberId(m);
                      const label = m.userId?.name ?? m.displayName ?? '?';
                      return (
                        <XStack key={mid} ai="center" jc="space-between" py="$2" px="$2" br="$2" hoverStyle={{ bg: '$splitpalBg' }}>
                          <XStack ai="center" gap="$2">
                            <input
                              type="checkbox"
                              checked={selectedParticipants.includes(mid)}
                              onChange={() => toggleParticipant(mid)}
                              style={{ accentColor: '#4F46E5', width: 16, height: 16 }}
                            />
                            <Text fontSize={14} col="$splitpalText">{label}{m.status === 'pending' && ' (pending)'}</Text>
                          </XStack>
                          {splitMode === 'equal' && selectedParticipants.includes(mid) && perPersonShare && (
                            <Text fontSize={13} col="$splitpalSubtext">{perPersonShare} {group.currency}</Text>
                          )}
                          {splitMode === 'custom' && selectedParticipants.includes(mid) && (
                            <input
                              type="number" min="0" step="0.01"
                              value={customShares[mid] || ''}
                              onChange={(e) => setCustomShares((p) => ({ ...p, [mid]: e.target.value }))}
                              placeholder="0.00"
                              style={{ ...inputStyle, width: 96, padding: '6px 10px' }}
                            />
                          )}
                        </XStack>
                      );
                    })}
                  </YStack>
                </YStack>

                <Button tag="button" type="submit" disabled={loading} bg="$splitpalPrimary" br="$3" h={48} pressStyle={{ opacity: 0.85 }}>
                  {loading ? <Spinner size="small" color="white" /> : <Text col="white" fontWeight="600" fontSize={15}>Add Expense</Text>}
                </Button>
              </YStack>
            </form>
          </YStack>
        </YStack>
      </ScrollView>
    </YStack>
  );
}
