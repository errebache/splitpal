import { animations, fonts, media, shorthands, themes, tokens } from '@tamagui/config/v3'
import { createTamagui } from 'tamagui'

const splitpalLight = {
  splitpalPrimary: '#4F46E5',
  splitpalPrimaryBg: '#EEF2FF',
  splitpalBg: '#F9FAFB',
  splitpalCard: '#ffffff',
  splitpalText: '#1F2937',
  splitpalSubtext: '#6B7280',
  splitpalBorder: '#E5E7EB',
  splitpalSuccess: '#10B981',
  splitpalSuccessBg: '#ECFDF5',
  splitpalWarning: '#D97706',
  splitpalWarningBg: '#FFFBEB',
  splitpalDanger: '#EF4444',
  splitpalDangerBg: '#FEF2F2',
}

const splitpalDark = {
  splitpalPrimary: '#6366F1',
  splitpalPrimaryBg: '#1E1B4B',
  splitpalBg: '#111827',
  splitpalCard: '#1F2937',
  splitpalText: '#F9FAFB',
  splitpalSubtext: '#9CA3AF',
  splitpalBorder: '#374151',
  splitpalSuccess: '#34D399',
  splitpalSuccessBg: '#064E3B',
  splitpalWarning: '#FBBF24',
  splitpalWarningBg: '#78350F',
  splitpalDanger: '#F87171',
  splitpalDangerBg: '#7F1D1D',
}

export const tamaguiConfig = createTamagui({
  animations,
  themes: {
    ...themes,
    light: { ...themes.light, ...splitpalLight } as any,
    dark: { ...themes.dark, ...splitpalDark } as any,
  },
  tokens,
  shorthands,
  fonts,
  media,
})

export type AppConfig = typeof tamaguiConfig

declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppConfig {}
}

export default tamaguiConfig
