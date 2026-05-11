import type { ConfigContext, ExpoConfig } from "expo/config";

type AppVariant = "qa" | "production";

const APP_VERSION = "1.0.0";
const APP_SLUG = "is-this-worth-it-north-cyprus";
const BASE_NAME = "Is This Worth It?";
const BASE_PACKAGE = "com.leosoltan47.isthisworthitnorthcyprus";

function getVariant(): AppVariant {
  return process.env.APP_VARIANT === "qa" ? "qa" : "production";
}

function getAndroidPackage(variant: AppVariant): string {
  return variant === "qa" ? `${BASE_PACKAGE}.qa` : BASE_PACKAGE;
}

function getAppName(variant: AppVariant): string {
  return variant === "qa" ? `${BASE_NAME} QA` : BASE_NAME;
}

function getScheme(variant: AppVariant): string {
  return variant === "qa" ? "worthitncy-qa" : "worthitncy";
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = getVariant();

  return {
    ...config,
    name: getAppName(variant),
    slug: APP_SLUG,
    scheme: getScheme(variant),
    version: APP_VERSION,
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    description:
      "North Cyprus price-sanity tool for receipt scans, product matches, and local market verdicts.",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff",
    },
    ios: {
      supportsTablet: false,
    },
    android: {
      package: getAndroidPackage(variant),
      versionCode: 1,
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundImage: "./assets/android-icon-background.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    plugins: [
      [
        "expo-image-picker",
        {
          cameraPermission:
            "Allow Is This Worth It? to capture receipt photos for OCR.",
          photosPermission:
            "Allow Is This Worth It? to upload receipt photos for OCR.",
        },
      ],
    ],
    extra: {
      ...config.extra,
      appVariant: variant,
      eas: {
        projectId: "84da85b2-6eff-44a0-8f4e-5e5994e26724",
      },
    },
  };
};
