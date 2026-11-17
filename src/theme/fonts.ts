import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';

import type { Language } from '@/stores/settings';

export const fontAssets = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
};

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold';

const inter: Record<FontWeight, string> = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

const arabic: Record<FontWeight, string> = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
};

/** Body text: Inter in English, IBM Plex Sans Arabic in Arabic. */
export function textFont(language: Language, weight: FontWeight = 'regular'): string {
  return language === 'ar' ? arabic[weight] : inter[weight];
}

/** Headings: Space Grotesk in English, IBM Plex Sans Arabic in Arabic. */
export function headingFont(language: Language, weight: 'medium' | 'bold' = 'bold'): string {
  if (language === 'ar') return arabic[weight];
  return weight === 'bold' ? 'SpaceGrotesk_700Bold' : 'SpaceGrotesk_500Medium';
}

/** Numbers are always Space Grotesk, in both languages. */
export function numberFont(weight: 'medium' | 'bold' = 'bold'): string {
  return weight === 'bold' ? 'SpaceGrotesk_700Bold' : 'SpaceGrotesk_500Medium';
}
