'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Text, Spinner } from 'tamagui';

interface Props {
  groupId: string;
  token: string;
  from: string;
  to: string;
  amount: number;
  fromName: string;
  toName: string;
  currency: string;
}

export default function SettleButton({ groupId, token, from, to, amount }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSettle() {
    setLoading(true);
    await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/groups/${groupId}/settlements`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ from, to, amount }),
      }
    );
    setLoading(false);
    router.refresh();
  }

  return (
    <Button
      onPress={handleSettle}
      disabled={loading}
      bg="$splitpalSuccess"
      br="$3"
      h={32}
      px="$3"
      pressStyle={{ opacity: 0.85 }}
    >
      {loading ? <Spinner size="small" color="white" /> : <Text col="white" fontSize={12} fontWeight="600">Mark paid</Text>}
    </Button>
  );
}
