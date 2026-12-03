import { useEffect, useMemo, useState } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  SharedValue,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/constants/palette';

/**
 * Opening of the app. "full" (first launch): the logo pulses, opens into concentric market rings, produce
 * bubbles circle the rings while the centre line changes, and "Commencer" enters the app. "brief" (later
 * launches): the logo pulse only, then the app.
 */
export type IntroMode = 'full' | 'brief';

const MESSAGES = [
  'Les prix du jour,\nmarché par marché',
  'Comparez Dantokpa, Ouando,\nBohicon et Arzèkè',
  'Soyez alerté quand\nun prix vous convient',
];

const PRODUCE: { name: string; image: ImageSourcePropType; ring: number; offset: number; speed: number; emoji: string }[] = [
  { name: 'Tomate', image: require('@/assets/images/tomate.jpg'), ring: 5, offset: 0.02, speed: 1, emoji: '📈' },
  { name: 'Piment', image: require('@/assets/images/piment.jpg'), ring: 4, offset: 0.3, speed: 1.25, emoji: '🔥' },
  { name: 'Oignon', image: require('@/assets/images/oignon.jpg'), ring: 5, offset: 0.52, speed: 1, emoji: '🛒' },
  { name: 'Gombo', image: require('@/assets/images/gombo.jpg'), ring: 3, offset: 0.7, speed: 1.5, emoji: '👍' },
  { name: 'Aubergine', image: require('@/assets/images/aubergine-locale.jpg'), ring: 4, offset: 0.82, speed: 1.25, emoji: '📉' },
  { name: 'Feuilles', image: require('@/assets/images/legume-feuille.jpg'), ring: 3, offset: 0.2, speed: 1.5, emoji: '🌿' },
];

const RINGS = 6;
const ORBIT_MS = 26000;

export function IntroScreen({ mode, onDone }: { mode: IntroMode; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const backdrop = useSharedValue(0); // white -> green
  const logoScale = useSharedValue(0.7);
  const logoOpacity = useSharedValue(0);
  const logoLift = useSharedValue(0); // 0 centred, 1 docked at the top
  const ringsOpen = useSharedValue(0);
  const orbit = useSharedValue(0);
  const exit = useSharedValue(0);

  const [stage, setStage] = useState<'logo' | 'rings'>('logo');
  const [messageIndex, setMessageIndex] = useState(0);
  const [popTick, setPopTick] = useState(0);

  // Ring geometry: vertical ovals around the centre of the screen.
  const center = { x: width / 2, y: height * 0.47 };
  const rings = useMemo(() => Array.from({ length: RINGS }, (_, index) => {
    const ringWidth = Math.min(width * 0.92, 420) * (0.36 + 0.128 * index);
    return { width: ringWidth, height: Math.min(ringWidth * 1.5, height * 0.66 * (0.36 + 0.128 * index) / 1.0) };
  }), [width, height]);

  useEffect(() => {
    backdrop.set(withTiming(1, { duration: 350 }));
    logoOpacity.set(withTiming(1, { duration: 350 }));
    logoScale.set(reduceMotion
      ? withTiming(1, { duration: 200 })
      : withSequence(
          withTiming(1, { duration: 420, easing: Easing.out(Easing.back(1.6)) }),
          withTiming(1.1, { duration: 260, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 300, easing: Easing.inOut(Easing.quad) }),
        ));

    if (mode === 'brief') {
      const leave = setTimeout(() => {
        exit.set(withTiming(1, { duration: 320, easing: Easing.in(Easing.quad) }));
        setTimeout(onDone, 330);
      }, reduceMotion ? 450 : 1150);
      return () => clearTimeout(leave);
    }

    const open = setTimeout(() => {
      setStage('rings');
      logoLift.set(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.cubic) }));
      ringsOpen.set(withTiming(1, { duration: reduceMotion ? 1 : 900, easing: Easing.out(Easing.cubic) }));
      if (!reduceMotion) orbit.set(withRepeat(withTiming(1, { duration: ORBIT_MS, easing: Easing.linear }), -1, false));
    }, reduceMotion ? 300 : 1250);
    return () => clearTimeout(open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Centre line changes every 2.8 s; a reaction pops on one bubble every 1.9 s.
  useEffect(() => {
    if (stage !== 'rings') return undefined;
    const messages = setInterval(() => setMessageIndex((index) => (index + 1) % MESSAGES.length), 2800);
    const pops = reduceMotion ? undefined : setInterval(() => setPopTick((tick) => tick + 1), 1900);
    return () => { clearInterval(messages); if (pops) clearInterval(pops); };
  }, [stage, reduceMotion]);

  const finish = () => {
    exit.set(withTiming(1, { duration: 380, easing: Easing.in(Easing.quad) }));
    setTimeout(onDone, 390);
  };

  const backdropStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(backdrop.value, [0, 1], ['#FFFFFF', colors.forestDark]),
    opacity: 1 - exit.value,
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: backdrop.value * 0.55 }));
  const logoStyle = useAnimatedStyle(() => {
    const top = 64 - center.y; // distance from the centre to the docked position
    return {
      opacity: logoOpacity.value,
      transform: [
        { translateY: logoLift.value * top },
        { scale: logoScale.value * (1 - 0.45 * logoLift.value) * (1 + 0.25 * exit.value) },
      ],
    };
  });
  const brandStyle = useAnimatedStyle(() => ({ opacity: logoLift.value, transform: [{ translateY: (1 - logoLift.value) * 8 }] }));

  const poppedIndex = popTick % PRODUCE.length;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, backdropStyle]} accessibilityViewIsModal>
      <Animated.View pointerEvents="none" style={[styles.glow, { left: center.x - width * 0.6, top: center.y - width * 0.6, width: width * 1.2, height: width * 1.2, borderRadius: width * 0.6 }, glowStyle]} />

      {stage === 'rings' && rings.map((ring, index) => (
        <Ring key={index} index={index} open={ringsOpen} center={center} size={ring} />
      ))}

      {stage === 'rings' && PRODUCE.map((item, index) => (
        <Bubble key={item.name} item={item} orbit={orbit} open={ringsOpen} center={center} ring={rings[item.ring]} pop={popTick > 0 && poppedIndex === index ? popTick : 0} />
      ))}

      <Animated.View pointerEvents="none" style={[styles.logoWrap, { top: center.y - 48 }, logoStyle]}>
        <View style={styles.logoDisc}><Image source={require('@/assets/images/logo.png')} style={styles.logo} resizeMode="contain" accessibilityIgnoresInvertColors /></View>
      </Animated.View>

      {stage === 'rings' && (
        <>
          <Animated.View pointerEvents="none" style={[styles.brand, brandStyle]}>
            <Text style={styles.brandText} accessibilityRole="header">Marchés maraîchers</Text>
            <Text style={styles.brandSub}>Bénin · Information de prix</Text>
          </Animated.View>

          <View pointerEvents="none" style={[styles.messageWrap, { top: center.y - 34 }]}>
            <Animated.Text key={messageIndex} entering={FadeIn.duration(420)} exiting={FadeOut.duration(260)} style={styles.message}>
              {MESSAGES[messageIndex]}
            </Animated.Text>
          </View>

          <Animated.View entering={FadeIn.delay(reduceMotion ? 0 : 900).duration(500)} style={styles.footer}>
            <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="Commencer" style={({ pressed }) => [styles.start, pressed && styles.startPressed]}>
              <Text style={styles.startText}>Commencer</Text>
            </Pressable>
          </Animated.View>
        </>
      )}
    </Animated.View>
  );
}

function Ring({ index, open, center, size }: { index: number; open: SharedValue<number>; center: { x: number; y: number }; size: { width: number; height: number } }) {
  const style = useAnimatedStyle(() => {
    // Inner rings open first, outer ones follow.
    const local = Math.min(1, Math.max(0, open.value * 1.6 - index * 0.12));
    return { opacity: local * (0.16 + index * 0.03), transform: [{ scale: 0.35 + 0.65 * local }] };
  });
  return <Animated.View pointerEvents="none" style={[styles.ring, { left: center.x - size.width / 2, top: center.y - size.height / 2, width: size.width, height: size.height, borderRadius: size.width / 2 }, style]} />;
}

function Bubble({ item, orbit, open, center, ring, pop }: {
  item: (typeof PRODUCE)[number]; orbit: SharedValue<number>; open: SharedValue<number>;
  center: { x: number; y: number }; ring: { width: number; height: number }; pop: number;
}) {
  const popValue = useSharedValue(0);
  useEffect(() => {
    if (!pop) return;
    popValue.set(0);
    popValue.set(withSequence(withTiming(1, { duration: 280, easing: Easing.out(Easing.back(2)) }), withDelay(650, withTiming(2, { duration: 420 }))));
  }, [pop, popValue]);

  const size = 54;
  const style = useAnimatedStyle(() => {
    const angle = 2 * Math.PI * (orbit.value * item.speed + item.offset) - Math.PI / 2;
    const reveal = Math.min(1, Math.max(0, open.value * 1.4 - 0.25));
    return {
      opacity: reveal,
      transform: [
        { translateX: center.x - size / 2 + Math.cos(angle) * (ring.width / 2) },
        { translateY: center.y - size / 2 + Math.sin(angle) * (ring.height / 2) },
        { scale: 0.6 + 0.4 * reveal },
      ],
    };
  });
  const emojiStyle = useAnimatedStyle(() => ({
    opacity: popValue.value <= 1 ? popValue.value : 2 - popValue.value,
    transform: [{ translateY: -popValue.value * 14 }, { scale: 0.6 + Math.min(1, popValue.value) * 0.5 }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.bubble, style]}>
      <View style={styles.bubblePhoto}><Image source={item.image} style={styles.bubbleImage} /></View>
      <View style={styles.bubbleTag}><Text style={styles.bubbleTagText}>{item.name}</Text></View>
      <Animated.Text style={[styles.emoji, emojiStyle]}>{item.emoji}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, overflow: 'hidden' },
  glow: { position: 'absolute', backgroundColor: colors.forest },
  ring: { position: 'absolute', borderWidth: 1.5, borderColor: '#FFFFFF' },
  logoWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  logoDisc: { width: 96, height: 96, borderRadius: 48, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  logo: { width: 74, height: 74 },
  brand: { position: 'absolute', top: 104, left: 0, right: 0, alignItems: 'center' },
  brandText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  brandSub: { color: colors.lime, fontSize: 12, fontWeight: '600', marginTop: 2 },
  messageWrap: { position: 'absolute', left: 48, right: 48, height: 68, alignItems: 'center', justifyContent: 'center' },
  message: { color: '#FFFFFF', fontSize: 17, lineHeight: 23, fontWeight: '700', textAlign: 'center' },
  bubble: { position: 'absolute', left: 0, top: 0, width: 54, alignItems: 'center' },
  bubblePhoto: { width: 54, height: 54, borderRadius: 27, borderWidth: 3, borderColor: '#FFFFFF', overflow: 'hidden', backgroundColor: colors.pale },
  bubbleImage: { width: '100%', height: '100%' },
  bubbleTag: { marginTop: -8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.lime },
  bubbleTagText: { color: colors.forestDark, fontSize: 12, fontWeight: '800' },
  emoji: { position: 'absolute', top: -20, right: -12, fontSize: 22 },
  footer: { position: 'absolute', left: 24, right: 24, bottom: 42 },
  start: { height: 54, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  startPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  startText: { color: colors.forestDark, fontSize: 17, fontWeight: '800' },
});
