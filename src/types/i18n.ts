export type SupportedLocale = 'en' | 'kn' | 'hi' | 'ta' | 'te' | 'ml';

export interface LocaleOption {
  code: SupportedLocale;
  nativeName: string;
  englishName: string;
}

export const SUPPORTED_LOCALES: readonly LocaleOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam' },
] as const;
