import * as ImagePicker from "expo-image-picker";
import {
  FileSystemUploadType,
  uploadAsync as uploadFileAsync,
} from "expo-file-system/legacy";
import { Platform } from "react-native";

import { backendClient } from "../backend/client";
import type { ReceiptExtractionResult } from "../backend/types";
import type { Locale } from "../i18n";

export type ReceiptAsset = {
  uri: string;
  fileName: string;
  fileSize?: number;
  mimeType: string;
};

const pickerOptions = {
  allowsEditing: false,
  base64: false,
  mediaTypes: ["images"] as ImagePicker.MediaType[],
  quality: 0.9,
};

export async function captureReceiptImage(): Promise<ReceiptAsset | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();

  if (!permission.granted) {
    throw new Error("Camera permission is required to capture a receipt.");
  }

  const result = await ImagePicker.launchCameraAsync(pickerOptions);
  return normalizePickerResult(result);
}

export async function pickReceiptImage(): Promise<ReceiptAsset | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    throw new Error(
      "Photo library permission is required to upload a receipt.",
    );
  }

  const result = await ImagePicker.launchImageLibraryAsync(pickerOptions);
  return normalizePickerResult(result);
}

export async function uploadAndProcessReceipt({
  asset,
  locale,
}: {
  asset: ReceiptAsset;
  locale: Locale;
}): Promise<ReceiptExtractionResult> {
  const uploadSession = await backendClient.createReceiptUploadSession();
  const storageId = await uploadReceiptBinary(
    uploadSession.data.uploadUrl,
    asset,
  );

  await backendClient.registerReceiptUpload({
    fileId: uploadSession.data.fileId,
    storageId,
    fileName: asset.fileName,
    fileSize: asset.fileSize,
    mimeType: asset.mimeType,
  });

  const result = await backendClient.processReceipt({
    fileId: uploadSession.data.fileId,
    locale,
  });

  return result.data;
}

function normalizePickerResult(
  result: ImagePicker.ImagePickerResult,
): ReceiptAsset | null {
  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  return {
    uri: asset.uri,
    fileName: asset.fileName ?? `receipt-${Date.now()}.jpg`,
    fileSize: asset.fileSize ?? undefined,
    mimeType: asset.mimeType ?? inferMimeType(asset.fileName),
  };
}

async function uploadReceiptBinary(
  uploadUrl: string,
  asset: ReceiptAsset,
): Promise<string> {
  if (Platform.OS === "web") {
    const fileResponse = await fetch(asset.uri);
    const blob = await fileResponse.blob();
    const response = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Content-Type": asset.mimeType,
      },
      body: blob,
    });

    if (!response.ok) {
      throw new Error(`Receipt upload failed with status ${response.status}.`);
    }

    const payload = (await response.json()) as { storageId?: string };
    if (!payload.storageId) {
      throw new Error("Receipt upload did not return a storage id.");
    }

    return payload.storageId;
  }

  const response = await uploadFileAsync(uploadUrl, asset.uri, {
    httpMethod: "POST",
    uploadType: FileSystemUploadType.BINARY_CONTENT,
    headers: {
      "Content-Type": asset.mimeType,
    },
  });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Receipt upload failed with status ${response.status}.`);
  }

  const payload = JSON.parse(response.body || "{}") as { storageId?: string };
  if (!payload.storageId) {
    throw new Error("Receipt upload did not return a storage id.");
  }

  return payload.storageId;
}

function inferMimeType(fileName?: string | null) {
  if (!fileName) {
    return "image/jpeg";
  }

  const normalized = fileName.toLowerCase();

  if (normalized.endsWith(".png")) {
    return "image/png";
  }

  if (normalized.endsWith(".webp")) {
    return "image/webp";
  }

  return "image/jpeg";
}
