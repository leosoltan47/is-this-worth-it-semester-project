import mockAsyncStorage from "@react-native-async-storage/async-storage/jest/async-storage-mock";

jest.mock("@react-native-async-storage/async-storage", () => mockAsyncStorage);
jest.mock("expo-image-picker", () => ({
  MediaType: {
    images: "images",
  },
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: true,
    assets: null,
  })),
}));
jest.mock("expo-file-system/legacy", () => ({
  FileSystemUploadType: {
    BINARY_CONTENT: 0,
  },
  uploadAsync: jest.fn(async () => ({
    status: 200,
    body: JSON.stringify({ storageId: "storage-mock" }),
  })),
}));

beforeEach(async () => {
  await mockAsyncStorage.clear();
});
