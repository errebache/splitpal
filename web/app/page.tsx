'use client';

import Link from 'next/link';
import { YStack, XStack, Text, Button } from 'tamagui';

export default function Home() {
  return (
    <YStack minHeight="100vh" ai="center" jc="center" bg="$splitpalPrimaryBg">
      <YStack ai="center" gap="$5">
        <Text fontSize={52} fontWeight="bold" col="$splitpalPrimary" ta="center">
          💰 SplitPal
        </Text>
        <Text fontSize={20} col="$splitpalSubtext" ta="center">
          Split expenses with friends, effortlessly.
        </Text>
        <XStack gap="$3">
          <Link href="/login" style={{ textDecoration: 'none' }}>
            <Button bg="$splitpalPrimary" br="$4" px="$5" h={48} pressStyle={{ opacity: 0.85 }}>
              <Text col="white" fontWeight="600" fontSize={15}>Login</Text>
            </Button>
          </Link>
          <Link href="/register" style={{ textDecoration: 'none' }}>
            <Button
              bg="$splitpalCard"
              br="$4"
              px="$5"
              h={48}
              bw={1}
              bc="$splitpalPrimary"
              pressStyle={{ opacity: 0.85 }}
            >
              <Text col="$splitpalPrimary" fontWeight="600" fontSize={15}>Register</Text>
            </Button>
          </Link>
        </XStack>
      </YStack>
    </YStack>
  );
}
