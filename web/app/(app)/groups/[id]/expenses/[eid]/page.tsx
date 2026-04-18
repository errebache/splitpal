'use client';

import { useEffect, useState, use } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { YStack, XStack, Text, Button, Spinner } from 'tamagui';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const CATEGORY_ICONS: Record<string, string> = {
  food: '🍕', transport: '🚗', lodging: '🏠', entertainment: '🎉', other: '💸',
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export default function ExpenseDetailPage({ params }: { params: Promise<{ id: string; eid: string }> }) {
  const { id: groupId, eid } = use(params);
  const { data: session, status } = useSession();
  const router = useRouter();

  const [expense, setExpense] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [shareMsg, setShareMsg] = useState('');

  const token = (session as any)?.accessToken as string | undefined;

  useEffect(() => { if (status === 'unauthenticated') router.push('/login'); }, [status]);

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/api/groups/${groupId}/expenses/${eid}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => { if (data.error) router.push(`/groups/${groupId}`); else setExpense(data); })
      .finally(() => setLoading(false));
  }, [token, groupId, eid]);

  async function handleArchive() {
    setArchiving(true);
    const res = await fetch(`${API}/api/groups/${groupId}/expenses/${eid}/archive`, {
      method: 'PUT', headers: { Authorization: `Bearer ${token}` },
    });
    setExpense(await res.json());
    setArchiving(false);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await fetch(`${API}/api/groups/${groupId}/expenses/${eid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      router.push(`/groups/${groupId}`);
    } catch { setDeleting(false); setShowDeleteModal(false); }
  }

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: expense.title, url }); } catch {} }
    else { await navigator.clipboard.writeText(url); setShareMsg('Copied!'); setTimeout(() => setShareMsg(''), 2000); }
  }

  if (loading || !expense) {
    return <YStack minHeight="100vh" bg="$splitpalBg" ai="center" jc="center"><Spinner size="large" color="$splitpalPrimary" /></YStack>;
  }

  return (
    <YStack minHeight="100vh" bg="$splitpalBg">
      <XStack bg="$splitpalCard" px="$5" py="$4" ai="center" gap="$3" bbw={1} bbc="$splitpalBorder">
        <Link href={`/groups/${groupId}`} style={{ textDecoration: 'none' }}>
          <Text fontSize={20} col="$splitpalSubtext">←</Text>
        </Link>
        <Text fontSize={17} fontWeight="600" col="$splitpalText">Expense details</Text>
      </XStack>

      <YStack maxWidth={560} w="100%" px="$5" py="$5" gap="$4" mx="auto">
        {expense.archived && (
          <YStack bg="$splitpalBg" br="$3" bw={1} bc="$splitpalBorder" p="$3" ai="center">
            <Text fontSize={13} col="$splitpalSubtext">This expense is archived</Text>
          </YStack>
        )}

        <YStack bg="$splitpalCard" br="$4" bw={1} bc="$splitpalBorder" p="$4" gap="$4">
          {/* Header */}
          <XStack ai="flex-start" gap="$3">
            <Text fontSize={32}>{CATEGORY_ICONS[expense.category] || '💸'}</Text>
            <YStack f={1} gap="$0.5">
              <Text fontSize={20} fontWeight="bold" col="$splitpalText">{expense.title}</Text>
              <Text fontSize={13} col="$splitpalSubtext" style={{ textTransform: 'capitalize' }}>{expense.category}</Text>
            </YStack>
            <Text fontSize={20} fontWeight="bold" col="$splitpalPrimary">
              {expense.amount.toFixed(2)} {expense.currency}
            </Text>
          </XStack>

          {/* Meta */}
          <YStack gap="$2" pt="$3" style={{ borderTop: '1px solid #E5E7EB' }}>
            {[
              ['Paid by', expense.paidBy?.name || 'Utilisateur supprime'],
              ['Date', formatDate(expense.date)],
              ['Added by', expense.createdBy?.name || '—'],
              ['Created', formatDate(expense.createdAt)],
              ...(expense.updatedAt !== expense.createdAt ? [['Last modified', formatDate(expense.updatedAt)]] : []),
            ].map(([label, value]) => (
              <XStack key={label} jc="space-between">
                <Text fontSize={14} col="$splitpalSubtext">{label}</Text>
                <Text fontSize={14} fontWeight="500" col="$splitpalText">{value}</Text>
              </XStack>
            ))}
          </YStack>

          {/* Participants */}
          <YStack gap="$2" pt="$3" style={{ borderTop: '1px solid #E5E7EB' }}>
            <Text fontSize={14} fontWeight="600" col="$splitpalText">
              Participants ({expense.participants.length})
            </Text>
            {expense.participants.map((p: any) => (
              <XStack key={p._id} ai="center" jc="space-between">
                <XStack ai="center" gap="$2">
                  <YStack w={28} h={28} br="$10" bg="$splitpalPrimaryBg" ai="center" jc="center">
                    <Text fontSize={11} fontWeight="bold" col="$splitpalPrimary">{p.userId?.name?.[0]?.toUpperCase() || '?'}</Text>
                  </YStack>
                  <Text fontSize={14} col="$splitpalText">{p.userId?.name || '—'}</Text>
                </XStack>
                <Text fontSize={14} fontWeight="600" col="$splitpalText">{p.share.toFixed(2)} {expense.currency}</Text>
              </XStack>
            ))}
          </YStack>

          {expense.notes && (
            <YStack gap="$1" pt="$3" style={{ borderTop: '1px solid #E5E7EB' }}>
              <Text fontSize={12} col="$splitpalSubtext" fontWeight="600">Notes</Text>
              <Text fontSize={14} col="$splitpalText">{expense.notes}</Text>
            </YStack>
          )}
        </YStack>

        {/* Actions */}
        <XStack gap="$3" flexWrap="wrap">
          <Link href={`/groups/${groupId}/expenses/${eid}/edit`} style={{ textDecoration: 'none', flex: 1 }}>
            <Button f={1} bg="$splitpalCard" br="$3" h={44} bw={1} bc="$splitpalBorder" pressStyle={{ opacity: 0.85 }}>
              <Text col="$splitpalText" fontWeight="500">Edit</Text>
            </Button>
          </Link>
          <Button f={1} onPress={handleShare} bg="$splitpalCard" br="$3" h={44} bw={1} bc="$splitpalBorder" pressStyle={{ opacity: 0.85 }}>
            <Text col="$splitpalText" fontWeight="500">{shareMsg || 'Share'}</Text>
          </Button>
          <Button
            f={1}
            onPress={handleArchive}
            disabled={archiving}
            bg="$splitpalCard"
            br="$3" h={44} bw={1} bc="$splitpalPrimary"
            pressStyle={{ opacity: 0.85 }}
          >
            {archiving ? <Spinner size="small" color="$splitpalPrimary" /> : (
              <Text col="$splitpalPrimary" fontWeight="500">{expense.archived ? 'Unarchive' : 'Archive'}</Text>
            )}
          </Button>
          <Button
            f={1}
            onPress={() => setShowDeleteModal(true)}
            bg="$splitpalCard"
            br="$3" h={44} bw={1} bc="$splitpalDanger"
            pressStyle={{ opacity: 0.85 }}
          >
            <Text col="$splitpalDanger" fontWeight="500">Delete</Text>
          </Button>
        </XStack>
      </YStack>

      {/* Delete modal */}
      {showDeleteModal && (
        <YStack
          position="absolute" top={0} left={0} right={0} bottom={0}
          ai="center" jc="center" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 50 }}
          px="$4"
        >
          <YStack bg="$splitpalCard" br="$5" p="$5" maxWidth={380} w="100%" gap="$4" style={{ boxShadow: '0 8px 40px rgba(0,0,0,0.18)' }}>
            <Text fontSize={18} fontWeight="bold" col="$splitpalText">Delete expense?</Text>
            <Text fontSize={14} col="$splitpalSubtext">
              This will permanently delete &ldquo;{expense.title}&rdquo; and recalculate balances. This cannot be undone.
            </Text>
            <XStack gap="$3">
              <Button f={1} onPress={() => setShowDeleteModal(false)} disabled={deleting} bg="$splitpalCard" br="$3" h={44} bw={1} bc="$splitpalBorder" pressStyle={{ opacity: 0.85 }}>
                <Text col="$splitpalText" fontWeight="500">Cancel</Text>
              </Button>
              <Button f={1} onPress={handleDelete} disabled={deleting} bg="$splitpalDanger" br="$3" h={44} pressStyle={{ opacity: 0.85 }}>
                {deleting ? <Spinner size="small" color="white" /> : <Text col="white" fontWeight="600">Delete</Text>}
              </Button>
            </XStack>
          </YStack>
        </YStack>
      )}
    </YStack>
  );
}
