'use client';

import { TamaguiProvider as BaseTamaguiProvider } from 'tamagui';
import tamaguiConfig from '../tamagui.config';

export default function TamaguiProvider({ children }: { children: React.ReactNode }) {
  return (
    <BaseTamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {children}
    </BaseTamaguiProvider>
  );
}
