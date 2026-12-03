import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { IntroMode, IntroScreen } from '@/components/intro-screen';
import { SessionProvider, useSession } from '@/lib/session';

void SplashScreen.preventAutoHideAsync();

const INTRO_SEEN_KEY = 'intro-seen-v1';

async function introAlreadySeen(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') return typeof localStorage !== 'undefined' && localStorage.getItem(INTRO_SEEN_KEY) === '1';
    return (await SecureStore.getItemAsync(INTRO_SEEN_KEY)) === '1';
  } catch {
    return false;
  }
}

async function rememberIntroSeen(): Promise<void> {
  try {
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.setItem(INTRO_SEEN_KEY, '1'); }
    else await SecureStore.setItemAsync(INTRO_SEEN_KEY, '1');
  } catch {
    // Not remembered: the full intro shows again next time, nothing breaks.
  }
}

function AppNavigator() {
  const { ready } = useSession();
  // Full opening the first time, a short logo pulse on later launches.
  const [intro, setIntro] = useState<IntroMode | 'done' | null>(null);

  useEffect(() => {
    void introAlreadySeen().then((seen) => setIntro(seen ? 'brief' : 'full'));
  }, []);

  useEffect(() => {
    if (ready && intro !== null) void SplashScreen.hideAsync();
  }, [ready, intro]);

  if (!ready || intro === null) return null;

  const finishIntro = () => {
    if (intro === 'full') void rememberIntroSeen();
    setIntro('done');
  };

  return (
    <>
      <StatusBar style={intro === 'done' ? 'dark' : 'light'} />
      <AppTabs />
      {intro !== 'done' && <IntroScreen mode={intro} onDone={finishIntro} />}
    </>
  );
}

export default function RootLayout() {
  return <SessionProvider><AppNavigator /></SessionProvider>;
}
