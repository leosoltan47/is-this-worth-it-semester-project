import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { t, type Locale } from '../i18n';
import { colors, radius, typography, shadows } from '../theme/tokens';
import { textShadowStyle } from '../theme/shadow';

/**
 * Processing screen matching brutalist aesthetic:
 * - Floating receipt graphic with rigid borders and hard shadow
 * - Square search badge overlaid bottom-right
 * - Sparkle decorations around the graphic
 * - Localized title and subtitle copy
 * - Whole graphic floats up/down on loop
 */
export function ProcessingScreen({ locale = 'en' }: { locale?: Locale }) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const ellipsisAnim = useRef(new Animated.Value(0)).current;
  const sparkle1 = useRef(new Animated.Value(0.4)).current;
  const sparkle2 = useRef(new Animated.Value(0.6)).current;
  const sparkle3 = useRef(new Animated.Value(0.5)).current;
  const useNativeDriver = Platform.OS !== 'web';

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -10,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
      ])
    );
    floatLoop.start();

    const pulseStar = (anim: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, { toValue: 1, duration: 600, useNativeDriver }),
          Animated.timing(anim, { toValue: 0.25, duration: 600, useNativeDriver }),
        ])
      );

    const sparkleLoops = [
      pulseStar(sparkle1, 0),
      pulseStar(sparkle2, 400),
      pulseStar(sparkle3, 800),
    ];
    sparkleLoops.forEach((animation) => animation.start());

    // Ellipsis counter 0→3 on loop
    const ellipsisLoop = Animated.loop(
      Animated.timing(ellipsisAnim, {
        toValue: 3,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    ellipsisLoop.start();

    return () => {
      floatLoop.stop();
      sparkleLoops.forEach((animation) => animation.stop());
      ellipsisLoop.stop();
    };
  }, [floatAnim, ellipsisAnim, sparkle1, sparkle2, sparkle3, useNativeDriver]);

  return (
    <View style={styles.screen}>
      {/* Floating Graphic */}
      <Animated.View style={[styles.graphicWrap, { transform: [{ translateY: floatAnim }] }]}>
        {/* Receipt card */}
        <View style={styles.receipt}>
          <View style={styles.line} />
          <View style={[styles.line, { width: '75%' }]} />
          <View style={[styles.line, { width: '88%' }]} />
          <View style={styles.line} />
          <View style={[styles.line, { width: '52%' }]} />
          {/* Jagged bottom using triangles or blocks? We can use alternating square blocks for a brutalist tear */}
          <View style={styles.jaggedRow}>
            {Array.from({ length: 9 }).map((_, i) => (
              <View key={i} style={[styles.jagTooth, i % 2 === 0 ? styles.toothAlt : null]} />
            ))}
          </View>
        </View>

        {/* Search badge */}
        <View style={styles.searchBadge}>
          <Text style={styles.searchIcon}>🔎</Text>
        </View>

        {/* Sparkles */}
        <Animated.Text style={[styles.sparkle, styles.sparkleTopRight, { opacity: sparkle1 }]}>✦</Animated.Text>
        <Animated.Text style={[styles.sparkle, styles.sparkleTopLeft, { opacity: sparkle2 }]}>✦</Animated.Text>
        <Animated.Text style={[styles.sparkle, styles.sparkleBotLeft, { opacity: sparkle3 }]}>✦</Animated.Text>
      </Animated.View>

      {/* Copy */}
      <View style={styles.copy}>
        <AnimatedEllipsisTitle ellipsisAnim={ellipsisAnim} locale={locale} />
        <Text style={styles.detail}>{t('processing.detail', locale).toUpperCase()}</Text>
      </View>
    </View>
  );
}

function AnimatedEllipsisTitle({
  ellipsisAnim,
  locale,
}: {
  ellipsisAnim: Animated.Value;
  locale: Locale;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' }}>
      <Text style={styles.title}>{t('processing.title', locale)}</Text>
      <EllipsisDots anim={ellipsisAnim} />
    </View>
  );
}

function EllipsisDots({ anim }: { anim: Animated.Value }) {
  // Each dot appears at 1, 2, 3 respectively
  const dot1Opacity = anim.interpolate({ inputRange: [0, 0.9, 1, 3], outputRange: [0, 0, 1, 1] });
  const dot2Opacity = anim.interpolate({ inputRange: [0, 1.9, 2, 3], outputRange: [0, 0, 1, 1] });
  const dot3Opacity = anim.interpolate({ inputRange: [0, 2.9, 3, 3], outputRange: [0, 0, 1, 1] });
  return (
    <View style={{ flexDirection: 'row' }}>
      <Animated.Text style={[styles.ellipsisDot, { opacity: dot1Opacity }]}>.</Animated.Text>
      <Animated.Text style={[styles.ellipsisDot, { opacity: dot2Opacity }]}>.</Animated.Text>
      <Animated.Text style={[styles.ellipsisDot, { opacity: dot3Opacity }]}>.</Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 48,
  },

  // Graphic
  graphicWrap: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receipt: {
    width: 160,
    height: 190,
    backgroundColor: colors.panel,
    borderRadius: radius.none, // brutalist sharp
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 16,
    transform: [{ rotate: '-3deg' }],
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  line: {
    height: 10,
    width: '100%',
    borderRadius: radius.none,
    backgroundColor: colors.text, // high contrast black lines
  },
  jaggedRow: {
    position: 'absolute',
    bottom: -10,
    left: -2,
    right: -2, // to cover borders
    flexDirection: 'row',
  },
  jagTooth: {
    flex: 1,
    height: 12,
    backgroundColor: colors.panel,
    borderWidth: 2,
    borderColor: colors.text,
    borderTopWidth: 0,
    borderBottomWidth: 2,
  },
  toothAlt: {
    transform: [{ translateY: -4 }], // uneven brutalist tear
    backgroundColor: colors.background,
    borderBottomWidth: 0,
  },

  // Badge
  searchBadge: {
    position: 'absolute',
    right: -4,
    bottom: -8,
    width: 64,
    height: 64,
    borderRadius: radius.none, // square badge
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
    transform: [{ rotate: '12deg' }],
  },
  searchIcon: {
    fontSize: 28,
  },

  // Sparkles
  sparkle: {
    position: 'absolute',
    color: colors.primary,
    fontFamily: typography.mono,
    fontSize: 28,
    fontWeight: '800',
    ...textShadowStyle({
      color: colors.text,
      offsetX: 2,
      offsetY: 2,
      blur: 0,
      opacity: 1,
    }),
  },
  sparkleTopRight: { top: -16, right: -12 },
  sparkleTopLeft: { top: 30, left: -24, fontSize: 22 },
  sparkleBotLeft: { bottom: 20, left: -12, fontSize: 20 },

  // Copy
  copy: {
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontFamily: typography.serif,
    fontSize: 32,
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -1,
  },
  ellipsisDot: {
    fontFamily: typography.serif,
    fontSize: 32,
    color: colors.primary, // Red dots for contrast
  },
  detail: {
    fontFamily: typography.mono,
    fontSize: 12,
    color: colors.text,
    textAlign: 'center',
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});
