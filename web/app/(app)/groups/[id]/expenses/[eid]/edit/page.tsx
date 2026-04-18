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

type Member = { _id: string; userId: { _id: string; name: string; email: string }; role: string };

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 14px', border: '1px solid #E5E7EB',
  borderRadius: 8, backgroundColor: '#fff', color: '#1F2937',
  fontSize: 14, outline: 'none', boxSizing: 'border-box',
};

export default function EditExpensePage({ params }: { params: Promise<{ id: string; eid: string }> }) {
  const { id: groupId, eid } = use(params);
  const { data: session } = useSession();
  const router = useRouter();

  const [group, setGroup] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [category, setCategory] = useState('other');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const token = (session as any)?.accessToken;
  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  useEffect(() => {
    if (!token) return;
    Promise.all([
      fetch(`${API}/api/groups/${groupId}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()),
      fetch(`${API}/api/groups/${groupId}/expenses/${eid}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()),
    ]).then(([g, exp]) => {
      setGroup(g);
      setTitle(exp.title || '');
      setAmount(String(exp.amount || ''));
      setPaidBy(exp.paidBy?._id || exp.paidBy || '');
      setCategory(exp.category || 'other');
      setNotes(exp.notes || '');
      setDate(exp.date ? new Date(exp.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
      const participantIds: string[] = exp.participants.map((p: any) => p.userId?._id || p.userId);
      setSelectedParticipants(participantIds);
      const shares = exp.participants.map((p: any) => p.share);
      const allEqual = shares.every((s: number) => Math.abs(s - shares[0]) < 0.01);
      if (!allEqual) {
        setSplitMode('custom');
        const sharesMap: Record<string, string> = {};
        exp.participants.forEach((p: any) => { sharesMap[p.userId?._id || p.userId] = String(p.share); });
        setCustomShares(sharesMap);
      }
    }).finally(() => setLoading(false));
  }, [token, groupId, eid]);

  function toggleParticipant(userId: string) {
    setSelectedParticipants((prev) => prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (selectedParticipants.length === 0) { setError('Select at least one participant'); return; }
    const participants =
      splitMode === 'equal'
        ? selectedParticipants.map((userId) => ({ userId }))
        : selectedParticipants.map((userId) => ({ userId, share: parseFloat(customShares[userId] || '0') }));
    if (splitMode === 'custom') {
      const total = participants.reduce((s, p) => s + ((p as any).share || 0), 0);
      const amt = parseFloat(amount);
      if (Math.abs(total - amt) > 0.01) { setError(`Custom shares must sum to ${amt} (currently ${total.toFixed(2)})`); return; }
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/api/groups/${groupId}/expenses/${eid}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, amount: parseFloat(amount), paidBy, participants, category, notes, date, splitMode }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to update expense'); setSubmitting(false); return; }
      router.push(`/groups/${groupId}/expenses/${eid}`);
    } catch { setError('Network error'); setSubmitting(false); }
  }

  if (loading || !group) {
    return <YStack minHeight="100vh" bg="$splitpalBg" ai="center" jc="center"><Spinner size="large" color="$splitpalPrimary" /></YStack>;
  }

  const perPersonShare = splitMode === 'equal' && selectedParticipants.length > 0 && amount
    ? (parseFloat(amount) / selectedParticipants.length).toFixed(2) : null;

  return (
    <YStack minHeight="100vh" bg="$splitpalBg">
      <XStack bg="$splitpalCard" px="$5" py="$4" ai="center" gap="$3" bbw={1} bbc="$splitpalBorder">
        <Link href={`/groups/${groupId}/expenses/${eid}`} style={{ textDecoration: 'none' }}>
          <Text fontSize={20} col="$splitpalSubtext">←</Text>
        </Link>
        <Text fontSize={17} fontWeight="600" col="$splitpalText">Edit Expense</Text>
      </XStack>

      <ScrollView>
        <YStack maxWidth={560} w="100%" px="$5" py="$5" mx="auto">
          <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$5" gap="$4">
            {error && <YStack bg="$splitpalDangerBg" br="$3" p="$3"><Text fontSize={13} col="$splitpalDanger">{error}</Text></YStack>}
            <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
              <YStack gap="$4">
                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Description *</Text>
                  <Input value={title} onChangeText={setTitle} bg="$splitpalBg" bc="$splitpalBorder" br="$3" h={44} px="$3" />
                </YStack>
                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Amount ({group.currency}) *</Text>
                  <Input value={amount} onChangeText={setAmount} keyboardType="decimal-pad" bg="$splitpalBg" bc="$splitpalBorder" br="$3" h={44} px="$3" />
                </YStack>
                <YStack gap="$1">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Paid by *</Text>
                  <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} style={inputStyle}>
                    {group.members.map((m: Member) => <option key={m.userId._id} value={m.userId._id}>{m.userId.name}</option>)}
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
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Optional notes..." style={{ ...inputStyle, resize: 'none' }} />
                </YStack>
                <YStack gap="$2">
                  <Text fontSize={14} fontWeight="600" col="$splitpalText">Split</Text>
                  <XStack gap="$2">
                    {(['equal', 'custom'] as const).map((mode) => (
                      <Button key={mode} onPress={() => setSplitMode(mode)} bg={splitMode === mode ? '$splitpalPrimary' : '$splitpalBg'} br="$3" h={36} px="$4" pressStyle={{ opacity: 0.85 }}>
                        <Text col={splitMode === mode ? 'white' : '$splitpalSubtext'} fontSize={13} fontWeight="600">{mode === 'equal' ? 'Equal' : 'Custom'}</Text>
                      </Button>
                    ))}
                  </XStack>
                  <YStack gap="$1">
                    {group.members.map((m: Member) => (
                      <XStack key={m.userId._id} ai="center" jc="space-between" py="$2" px="$2" br="$2">
                        <XStack ai="center" gap="$2">
                          <input type="checkbox" checked={selectedParticipants.includes(m.userId._id)} onChange={() => toggleParticipant(m.userId._id)} style={{ accentColor: '#4F46E5', width: 16, height: 16 }} />
                          <Text fontSize={14} col="$splitpalText">{m.userId.name}</Text>
                        </XStack>
                        {splitMode === 'equal' && selectedParticipants.includes(m.userId._id) && perPersonShare && (
                          <Text fontSize={13} col="$splitpalSubtext">{perPersonShare} {group.currency}</Text>
                        )}
                        {splitMode === 'custom' && selectedParticipants.includes(m.userId._id) && (
                          <input type="number" min="0" step="0.01" value={customShares[m.userId._id] || ''} onChange={(e) => setCustomShares((p) => ({ ...p, [m.userId._id]: e.target.value }))} placeholder="0.00" style={{ ...inputStyle, width: 96, padding: '6px 10px' }} />
                        )}
                      </XStack>
                    ))}
                  </YStack>
                </YStack>
                <Button tag="button" type="submit" disabled={submitting} bg="$splitpalPrimary" br="$3" h={48} pressStyle={{ opacity: 0.85 }}>
                  {submitting ? <Spinner size="small" color="white" /> : <Text col="white" fontWeight="600" fontSize={15}>Save changes</Text>}
                </Button>
              </YStack>
            </form>
          </YStack>
        </YStack>
      </ScrollView>
    </YStack>
  );
}
