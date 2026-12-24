import type { Metadata, Viewport } from 'next';
import { Nunito, M_PLUS_Rounded_1c } from 'next/font/google';
import './globals.css';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ProfileProvider } from '@/contexts/ProfileContext';
import PwaRegister from '@/components/PwaRegister';
import TextScaleInit from '@/components/TextScaleInit';
import PwaInstallBanner from '@/components/PwaInstallBanner';
import SideNav from '@/components/SideNav';
import CalorieContextBar from '@/components/CalorieContextBar';
import FeedbackButton from '@/components/FeedbackButton';
import { StorageErrorNotice } from '@/components/StorageErrorNotice';
import { OutboxSync } from '@/components/OutboxSync';
import { ConsentPending } from '@/components/ConsentPending';
import { SignInReload } from '@/components/SignInReload';
import { getConsentStatus } from '@/lib/consent';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getServerUser } from '@/lib/supabase-server';
import { STUDY_BUILD } from '@/lib/study-build';

// Duolingo-style rounded type (design phase 2). Nunito is a variable font:
// loading the variable axis covers every weight 400–900 in one file
// (next/font docs-recommended over enumerating static weights). Latin only —
// Japanese text falls back to the rounded JP system fonts in --font-sans.
const nunito = Nunito({
  subsets: ['latin'],
  variable: '--font-nunito',
  display: 'swap',
});

// Rounded JP webfont fallback (design phase 4) so non-macOS devices keep the
// soft look for Japanese. Static font → weights must be enumerated. JP glyphs
// ship as unicode-range chunks (browsers fetch only used ranges); preload off
// since it sits behind Nunito for Latin.
const mplusRounded = M_PLUS_Rounded_1c({
  weight: ['400', '700', '800'],
  subsets: ['latin'],
  preload: false,
  variable: '--font-mplus-rounded',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://diet-tracker-two-blue.vercel.app'),
  title: {
    default: 'Diet Tracker — 食事・体重の記録',
    template: '%s | Diet Tracker',
  },
  description: '食事・体重を数タップで記録し、今日の残りカロリーとPFCを確認。持病・服薬に配慮した安全な食事提案つき（研究用アプリ）。',
  applicationName: 'Diet Tracker',
  keywords: ['diet', 'calorie', 'PFC', 'meal log', 'weight', 'nutrition', '食事記録', '体重', 'ダイエット'],
  authors: [{ name: 'Diet Tracker' }],
  creator: 'Diet Tracker',
  // PWA — open-graph
  openGraph: {
    type: 'website',
    siteName: 'Diet Tracker',
    title: 'Diet Tracker — 食事・体重の記録',
    description: '食事・体重を数タップで記録し、残りカロリーとPFCを確認できる研究用アプリ。',
  },
  // PWA — mobile web app
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Diet Tracker',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Allow pinch-zoom (WCAG 1.4.4): do NOT set maximumScale/userScalable.
  viewportFit: 'cover',           // for iPhone notch / Dynamic Island
  themeColor: [
    // Phase-1 palette: feather green / dark night surface
    { media: '(prefers-color-scheme: light)', color: '#58cc02' },
    { media: '(prefers-color-scheme: dark)',  color: '#131f24' },
  ],
};

/**
 * Study build: a signed-in user without confirmed consent gets the waiting
 * screen instead of the app, and none of the data providers are mounted.
 * Anonymous visitors pass (proxy.ts sends them to /login).
 */
async function consentGate(): Promise<{ screen: React.ReactNode | null; anonymous: boolean }> {
  if (!STUDY_BUILD || !isSupabaseConfigured()) return { screen: null, anonymous: false };
  const user = await getServerUser();
  if (!user) return { screen: null, anonymous: true };
  const status = await getConsentStatus(user.id);
  return { screen: status === 'consented' ? null : <ConsentPending failed={status === 'error'} />, anonymous: false };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const gate = await consentGate();
  if (gate.screen) {
    return (
      <html lang="ja" className={`${nunito.variable} ${mplusRounded.variable}`}>
        <body className="bg-[var(--background)] min-h-screen">{gate.screen}</body>
      </html>
    );
  }
  return (
    <html lang="ja" className={`${nunito.variable} ${mplusRounded.variable}`}>
      <body className="bg-[var(--background)] min-h-screen">
        <ProfileProvider>
          <LanguageProvider>
            {/* Desktop sidebar — hidden on mobile */}
            <aside
              aria-label="メインナビゲーション"
              className="
                hidden lg:flex flex-col
                fixed top-0 left-0 h-full w-56 z-40
                bg-card/90
                backdrop-blur-md
                border-r border-line
                shadow-[1px_0_20px_rgb(0,0,0,0.03)]
              "
            >
              <SideNav />
            </aside>

            {/* Main content — offset by sidebar width on desktop */}
            <div className="lg:ml-56">
              <CalorieContextBar />
              {children}
              <PwaInstallBanner />
            </div>
            <FeedbackButton />
            <StorageErrorNotice />
          </LanguageProvider>
        </ProfileProvider>
        <PwaRegister />
        {gate.anonymous ? <SignInReload /> : <OutboxSync />}
        <TextScaleInit />
      </body>
    </html>
  );
}
