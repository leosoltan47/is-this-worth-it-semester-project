import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { t, type Locale } from "../i18n";
import { colors, radius, typography, shadows } from "../theme/tokens";
import { shadowStyle, textShadowStyle } from "../theme/shadow";

type CameraScreenProps = {
  locale: Locale;
  onCapture: () => void;
  onPickFromLibrary: () => void;
  onCancel: () => void;
};

/**
 * Camera intake shell matching the Stitch camera_view design.
 * The screen keeps the stylized framing UI, while the shutter and gallery
 * controls now trigger the native picker/camera flow used by the OCR pipeline.
 */
export function CameraScreen({
  locale,
  onCapture,
  onPickFromLibrary,
  onCancel,
}: CameraScreenProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const useNativeDriver = Platform.OS !== "web";

  useEffect(() => {
    // Subtle breathe on the viewfinder
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.012,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
      ]),
    );
    pulseLoop.start();

    // Scan line sweep
    const scanLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver,
        }),
      ]),
    );
    scanLoop.start();

    return () => {
      pulseLoop.stop();
      scanLoop.stop();
    };
  }, [pulseAnim, scanLineAnim, useNativeDriver]);

  return (
    <View style={styles.root}>
      {/* Camera feed simulation — dark warm scrim */}
      <View style={styles.cameraBg} />

      <SafeAreaView style={styles.overlay}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            accessibilityLabel={t("camera.cancel", locale)}
            accessibilityRole="button"
            onPress={onCancel}
            style={({ pressed }) => [
              styles.cancelBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text style={styles.cancelText}>
              {t("camera.cancel", locale).toUpperCase()}
            </Text>
          </Pressable>

          <View style={styles.flashBtn}>
            <Text style={styles.flashIcon}>⚡</Text>
          </View>
        </View>

        {/* Instruction */}
        <Text style={styles.instruction}>
          {t("camera.instruction", locale).toUpperCase()}
        </Text>

        {/* Viewfinder */}
        <View style={styles.viewfinderRow}>
          <Animated.View
            style={[styles.viewfinder, { transform: [{ scale: pulseAnim }] }]}
          >
            {/* Scan line */}
            <Animated.View
              style={[
                styles.scanLine,
                {
                  transform: [
                    {
                      translateY: scanLineAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 220],
                      }),
                    },
                  ],
                },
              ]}
            />

            {/* Corner brackets */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </Animated.View>
        </View>

        {/* Bottom Controls */}
        <View style={styles.bottomBar}>
          {/* Gallery button */}
          <Pressable
            accessibilityLabel={t("camera.gallery", locale)}
            accessibilityRole="button"
            onPress={onPickFromLibrary}
            style={({ pressed }) => [
              styles.galleryBtn,
              pressed && { opacity: 0.7 },
            ]}
            testID="camera-gallery-button"
          >
            <Text style={styles.galleryIcon}>🖼️</Text>
          </Pressable>

          {/* Shutter */}
          <Pressable
            accessibilityLabel={t("home.primaryCta", locale)}
            accessibilityRole="button"
            onPress={onCapture}
            style={({ pressed }) => [
              styles.shutter,
              pressed && styles.shutterPressed,
            ]}
            testID="camera-capture-button"
          >
            <View style={styles.shutterInner} />
          </Pressable>

          {/* Spacer to center shutter */}
          <View style={styles.galleryBtn} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const CORNER_SIZE = 32;
const CORNER_THICKNESS = 4;
const CORNER_COLOR = colors.white;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#111",
  },
  cameraBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#1E1A16",
  },
  overlay: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingBottom: 36,
  },

  // Top bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  cancelText: {
    fontFamily: typography.mono,
    color: colors.white,
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 2,
    ...textShadowStyle({
      color: "rgba(0,0,0,0.8)",
      offsetX: 2,
      offsetY: 2,
      blur: 0,
      opacity: 1,
    }),
  },
  flashBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.none,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    ...shadowStyle({
      color: "#000",
      offsetX: 3,
      offsetY: 3,
      blur: 0,
      opacity: 1,
      elevation: 4,
    }),
  },
  flashIcon: {
    fontSize: 20,
  },

  // Instruction
  instruction: {
    fontFamily: typography.mono,
    color: colors.white,
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 1,
    textAlign: "center",
    ...textShadowStyle({
      color: "rgba(0,0,0,0.8)",
      offsetX: 2,
      offsetY: 2,
      blur: 0,
      opacity: 1,
    }),
    marginBottom: 8,
    backgroundColor: colors.primary,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: colors.text,
  },

  // Viewfinder
  viewfinderRow: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  viewfinder: {
    width: "85%",
    aspectRatio: 0.65,
    borderRadius: radius.none, // Sharp corners
    backgroundColor: "rgba(255,255,255,0.02)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
    overflow: "hidden",
  },
  scanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: colors.primary,
    opacity: 0.9,
    ...shadowStyle({
      color: colors.primary,
      offsetX: 0,
      offsetY: 4,
      blur: 0,
      opacity: 1,
      elevation: 4,
    }),
  },

  // Corners
  corner: {
    position: "absolute",
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: CORNER_COLOR,
    borderStyle: "solid",
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
  },

  // Bottom
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 16,
  },
  galleryBtn: {
    width: 60,
    height: 60,
    backgroundColor: colors.backgroundAccent,
    borderWidth: 2,
    borderColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.none,
    ...shadows.card,
  },
  galleryIcon: {
    fontSize: 24,
  },
  shutter: {
    width: 86,
    height: 86,
    borderRadius: radius.none,
    borderWidth: 4,
    borderColor: colors.white,
    backgroundColor: "#000",
    alignItems: "center",
    justifyContent: "center",
    ...shadowStyle({
      color: colors.primary,
      offsetX: 6,
      offsetY: 6,
      blur: 0,
      opacity: 1,
      elevation: 8,
    }),
  },
  shutterPressed: {
    transform: [{ translateX: 3 }, { translateY: 3 }],
    ...(Platform.OS === "web"
      ? { boxShadow: "0px 0px 0px 0px rgba(225, 75, 21, 1)" }
      : { shadowOffset: { width: 0, height: 0 } }),
  },
  shutterInner: {
    width: 64,
    height: 64,
    borderRadius: radius.none,
    backgroundColor: colors.primary,
  },
});
