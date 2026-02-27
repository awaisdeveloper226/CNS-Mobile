// app/screens/Upload/UploadFlowScreen.tsx

import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Package,
  UtensilsCrossed,
  Camera,
  Upload,
  User,
  Video,
  X,
} from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import { Audio } from "expo-av";
import * as DocumentPicker from "expo-document-picker";
import { Business, DeliveryType } from "../Detail/BusinessDetailScreen.types";
import { API_ENDPOINTS } from "../../constants/network";
import useAuth from "../../hooks/useAuth";

// CLOUDINARY CONFIGURATION
const CLOUDINARY_CLOUD_NAME = "dvmoaqsdb";
const CLOUDINARY_UPLOAD_PRESET = "ml_default";
const CLOUDINARY_API_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/upload`;

type ClientInstructionCategory = "parking" | "navigation" | "delivery";
type UploadStep = "select" | "create-business" | "details" | "preview";

interface UploadFlowScreenProps {
  onBack: () => void;
  onComplete: () => void;
  initialBusiness?: Business | null;
}

// CHANGE 1: Added localUri and uploading fields for optimistic UI
interface MediaItem {
  url: string;
  localUri?: string; // instant local preview URI before upload completes
  type: "image" | "video";
  thumbnail?: string;
  uploading?: boolean; // per-item upload spinner
  _key?: string; // internal dedup key
}

// Helper function to safely get the business ID (id or _id)
const getBusinessId = (business: Business | null | undefined): string | null =>
  business?.id || business?._id || null;

// Custom hook for debouncing
const useDebounce = (value: string, delay: number) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
};

// Cloudinary Upload Function
const uploadToCloudinary = async (
  uri: string,
  resourceType: "image" | "video",
): Promise<string> => {
  try {
    const formData = new FormData();

    // Extract file extension
    const fileExtension = uri.split(".").pop()?.toLowerCase() || "jpg";
    const fileName = `upload_${Date.now()}.${fileExtension}`;

    // Create file object for FormData
    const file: any = {
      uri,
      type:
        resourceType === "image"
          ? `image/${fileExtension}`
          : `video/${fileExtension}`,
      name: fileName,
    };

    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    formData.append("resource_type", resourceType);

    const response = await fetch(CLOUDINARY_API_URL, {
      method: "POST",
      body: formData,
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "Upload failed");
    }

    const data = await response.json();
    return data.secure_url;
  } catch (error: any) {
    console.error("Cloudinary upload error:", error);
    throw new Error(`Upload failed: ${error.message}`);
  }
};

// --- Create Business Form Component ---
const CreateBusinessForm = ({
  onBusinessCreated,
  onCancel,
}: {
  onBusinessCreated: (business: Business) => void;
  onCancel: () => void;
}) => {
  const { token } = useAuth();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [type, setType] = useState<"Mall" | "Standalone" | "Other">(
    "Standalone",
  );
  const [courierType, setCourierType] = useState<DeliveryType>("Both");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateBusiness = async () => {
    if (!name || !address) {
      Alert.alert("Error", "Name and Address are required.");
      return;
    }

    if (!token) {
      Alert.alert("Error", "Authentication token missing. Please log in.");
      return;
    }

    setIsCreating(true);
    try {
      const payload = {
        name,
        address,
        type,
        courierType,
      };

      const response = await fetch(API_ENDPOINTS.BUSINESSES, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create business.");
      }

      const newBusiness: Business = {
        id: data._id || data.id,
        _id: data._id,
        name: data.name,
        address: data.address,
        type: data.type,
        totalContributions: data.totalContributions,
        isVerified: data.isVerified,
      };

      Alert.alert("Success", "New business created! Now add instructions.");
      onBusinessCreated(newBusiness);
    } catch (err: any) {
      console.error("Creation Error:", err);
      Alert.alert("Error", `Failed to create business: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={styles.uploadContent}>
        <Text style={styles.sectionTitle}>New Business Details</Text>

        <Text style={styles.formLabel}>Business Name *</Text>
        <TextInput
          style={styles.inputField}
          placeholder="e.g. 'MegaMall Food Court'"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.formLabel}>Address *</Text>
        <TextInput
          style={styles.inputField}
          placeholder="Full address"
          value={address}
          onChangeText={setAddress}
        />

        <Text style={styles.formLabel}>Location Type *</Text>
        <View style={styles.typeSelectionButtons}>
          <Pressable
            style={[
              styles.typeButton,
              type === "Standalone" && styles.typeButtonActive,
            ]}
            onPress={() => setType("Standalone")}
          >
            <Text
              style={
                type === "Standalone"
                  ? styles.typeButtonTextActive
                  : styles.typeButtonText
              }
            >
              Standalone
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.typeButton,
              type === "Mall" && styles.typeButtonActive,
            ]}
            onPress={() => setType("Mall")}
          >
            <Text
              style={
                type === "Mall"
                  ? styles.typeButtonTextActive
                  : styles.typeButtonText
              }
            >
              Mall
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.typeButton,
              type === "Other" && styles.typeButtonActive,
            ]}
            onPress={() => setType("Other")}
          >
            <Text
              style={
                type === "Other"
                  ? styles.typeButtonTextActive
                  : styles.typeButtonText
              }
            >
              Other
            </Text>
          </Pressable>
        </View>

        <Text style={styles.formLabel}>Primary Delivery Type *</Text>
        <View style={styles.typeSelectionButtons}>
          <Pressable
            style={[
              styles.typeButton,
              courierType === "Courier/Parcel Delivery" &&
                styles.typeButtonActive,
            ]}
            onPress={() => setCourierType("Courier/Parcel Delivery")}
          >
            <Text
              style={
                courierType === "Courier/Parcel Delivery"
                  ? styles.typeButtonTextActive
                  : styles.typeButtonText
              }
            >
              Courier
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.typeButton,
              courierType === "Food Delivery" && styles.typeButtonActive,
            ]}
            onPress={() => setCourierType("Food Delivery")}
          >
            <Text
              style={
                courierType === "Food Delivery"
                  ? styles.typeButtonTextActive
                  : styles.typeButtonText
              }
            >
              Food
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.typeButton,
              courierType === "Both" && styles.typeButtonActive,
            ]}
            onPress={() => setCourierType("Both")}
          >
            <Text
              style={
                courierType === "Both"
                  ? styles.typeButtonTextActive
                  : styles.typeButtonText
              }
            >
              Both
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Buttons fixed at bottom */}
      <View style={styles.fixedBottomButtonContainer}>
        <View style={styles.fixedBottomButton}>
          <Pressable
            style={[
              styles.primaryButton,
              isCreating && styles.primaryButtonDisabled,
            ]}
            onPress={handleCreateBusiness}
            disabled={isCreating || !name || !address}
          >
            {isCreating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>
                Create & Add Instructions
              </Text>
            )}
          </Pressable>
          <Pressable onPress={onCancel} style={{ marginTop: 15 }}>
            <Text
              style={{
                textAlign: "center",
                color: "#6b7280",
                fontWeight: "500",
              }}
            >
              Cancel
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

// --- Main Component ---
export default function UploadFlowScreen({
  onBack,
  onComplete,
  initialBusiness = null,
}: UploadFlowScreenProps) {
  const { token, user } = useAuth();

  const [step, setStep] = useState<UploadStep>(
    initialBusiness ? "details" : "create-business",
  );
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(
    initialBusiness,
  );

  // Instruction Fields
  const [deliveryType, setDeliveryType] = useState<DeliveryType>(
    "Courier/Parcel Delivery",
  );
  const [category, setCategory] =
    useState<ClientInstructionCategory>("parking");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);

  // CHANGE 5: Removed global uploadingMedia state — replaced by per-item uploading flag

  // Audio recording state
  const [instructionMode, setInstructionMode] = useState<"write" | "record">(
    "write",
  );
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [searchResults, setSearchResults] = useState<Business[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Request permissions on mount
  useEffect(() => {
    (async () => {
      const { status: cameraStatus } =
        await ImagePicker.requestCameraPermissionsAsync();
      const { status: libraryStatus } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (cameraStatus !== "granted" || libraryStatus !== "granted") {
        Alert.alert(
          "Permissions Required",
          "Camera and media library permissions are needed to upload photos/videos.",
        );
      }
    })();
  }, []);

  // --- Media Upload Handlers ---

  // CHANGE 2 + 3: Optimistic UI — show local previews instantly, upload in background per-item
  const handlePhotoUpload = async () => {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.6,
      allowsEditing: false,
      exif: false,
    });

    if (!result.canceled && result.assets.length > 0) {
      // Show skeleton placeholders IMMEDIATELY as picker closes
      // Use a unique key per placeholder so we can match them later
      const placeholderKeys = result.assets.map(
        (_, i) => `placeholder_${Date.now()}_${i}`
      );

      const placeholders: MediaItem[] = result.assets.map((asset, i) => ({
        url: asset.uri,
        localUri: asset.uri,
        type: "image" as const,
        uploading: true,
        _key: placeholderKeys[i], // internal tracking key
      }));

      setMediaItems((prev) => [...prev, ...placeholders]);

      // Upload in parallel, match by key (not URI — URIs can collide)
      const uploadPromises = result.assets.map(async (asset, i) => {
        const key = placeholderKeys[i];
        try {
          const cloudinaryUrl = await uploadToCloudinary(asset.uri, "image");
          setMediaItems((prev) =>
            prev.map((item) =>
              (item as any)._key === key
                ? { ...item, url: cloudinaryUrl, uploading: false }
                : item,
            ),
          );
        } catch (err: any) {
          setMediaItems((prev) =>
            prev.filter((item) => (item as any)._key !== key),
          );
          Alert.alert("Upload Failed", `One image failed: ${err.message}`);
        }
      });

      await Promise.all(uploadPromises);
    }
  } catch (error: any) {
    Alert.alert("Error", `Failed to select photos: ${error.message}`);
  }
};

  const handleCameraCapture = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        // CHANGE 2: Lower quality + strip exif for smaller files = faster upload
        quality: 0.6,
        allowsEditing: false,
        aspect: [4, 3],
        exif: false,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];

        // CHANGE 3: Show local preview instantly
        const placeholder: MediaItem = {
          url: asset.uri,
          localUri: asset.uri,
          type: "image",
          uploading: true,
        };
        setMediaItems((prev) => [...prev, placeholder]);

        try {
          const cloudinaryUrl = await uploadToCloudinary(asset.uri, "image");
          setMediaItems((prev) =>
            prev.map((item) =>
              item.localUri === asset.uri
                ? { ...item, url: cloudinaryUrl, uploading: false }
                : item,
            ),
          );
          Alert.alert("Success", "Photo uploaded successfully!");
        } catch (uploadError: any) {
          setMediaItems((prev) =>
            prev.filter((item) => item.localUri !== asset.uri),
          );
          Alert.alert("Upload Failed", uploadError.message);
        }
      }
    } catch (error: any) {
      Alert.alert("Error", `Failed to capture photo: ${error.message}`);
    }
  };

  const handleVideoUpload = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsMultipleSelection: false,
        quality: 0.8,
        videoMaxDuration: 60,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];

        // Show video placeholder instantly
        const placeholder: MediaItem = {
          url: asset.uri,
          localUri: asset.uri,
          type: "video",
          uploading: true,
        };
        setMediaItems((prev) => [...prev, placeholder]);

        try {
          const cloudinaryUrl = await uploadToCloudinary(asset.uri, "video");
          setMediaItems((prev) =>
            prev.map((item) =>
              item.localUri === asset.uri
                ? { ...item, url: cloudinaryUrl, uploading: false }
                : item,
            ),
          );
          Alert.alert("Success", "Video uploaded successfully!");
        } catch (uploadError: any) {
          setMediaItems((prev) =>
            prev.filter((item) => item.localUri !== asset.uri),
          );
          Alert.alert("Upload Failed", uploadError.message);
        }
      }
    } catch (error: any) {
      Alert.alert("Error", `Failed to select video: ${error.message}`);
    }
  };

  const removeMediaItem = (index: number) => {
    Alert.alert("Remove Media", "Are you sure you want to remove this item?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          setMediaItems((prev) => prev.filter((_, i) => i !== index)),
      },
    ]);
  };

  // --- Audio Recording Handlers ---
  const handleStartRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Microphone permission is required to record audio.",
        );
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );

      setRecording(newRecording);
      setIsRecording(true);
      setRecordingDuration(0);

      // Timer for recording duration
      const timer = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);

      // Store timer ID to clear it later
      (newRecording as any).timerId = timer;
    } catch (error: any) {
      Alert.alert("Error", `Failed to start recording: ${error.message}`);
    }
  };

  const handleStopRecording = async () => {
    if (!recording) return;

    try {
      setIsRecording(false);

      // Clear timer
      if ((recording as any).timerId) {
        clearInterval((recording as any).timerId);
      }

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();

      if (uri) {
        setUploadingAudio(true);
        try {
          const cloudinaryUrl = await uploadToCloudinary(uri, "video");
          setAudioUrl(cloudinaryUrl);
          setAudioDuration(recordingDuration);
          Alert.alert("Success", "Audio recorded successfully!");
        } catch (uploadError: any) {
          Alert.alert("Upload Failed", uploadError.message);
        } finally {
          setUploadingAudio(false);
        }
      }

      setRecording(null);
    } catch (error: any) {
      Alert.alert("Error", `Failed to stop recording: ${error.message}`);
      setIsRecording(false);
    }
  };

  const handleAudioFromStorage = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setUploadingAudio(true);
        try {
          const cloudinaryUrl = await uploadToCloudinary(
            result.assets[0].uri,
            "video",
          );
          setAudioUrl(cloudinaryUrl);
          setAudioDuration(null);
          Alert.alert("Success", "Audio uploaded successfully!");
        } catch (uploadError: any) {
          Alert.alert("Upload Failed", uploadError.message);
        } finally {
          setUploadingAudio(false);
        }
      }
    } catch (error: any) {
      Alert.alert("Error", `Failed to select audio: ${error.message}`);
    }
  };

  const handleRemoveAudio = () => {
    Alert.alert(
      "Remove Audio",
      "Are you sure you want to remove this audio instruction?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setAudioUrl(null);
            setAudioDuration(null);
          },
        },
      ],
    );
  };

  // Live Search Function
  const fetchExistingBusinesses = useCallback(async (query: string) => {
    setSearchError(null);
    if (query.trim() === "") {
      setSearchResults([]);
      return;
    }

    setLoadingSearch(true);
    try {
      const url = `${API_ENDPOINTS.BUSINESSES}?search=${encodeURIComponent(query)}`;
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to search businesses.");
      }

      const data: Business[] = await response.json();
      setSearchResults(data);
    } catch (err: any) {
      console.error("Business Search Error:", err);
      setSearchError(`Search failed: ${err.message}`);
      setSearchResults([]);
    } finally {
      setLoadingSearch(false);
    }
  }, []);

  useEffect(() => {
    fetchExistingBusinesses(debouncedSearchQuery);
  }, [debouncedSearchQuery, fetchExistingBusinesses]);

  // Map category to backend enum
  const mapCategoryToBackend = (
    clientCat: ClientInstructionCategory,
  ): string => {
    switch (clientCat) {
      case "parking":
        return "Parking / Entry Points";
      case "navigation":
        return "Navigation to Store Inside Mall";
      case "delivery":
        if (deliveryType === "Food Delivery")
          return "Food Delivery Instructions";
        if (deliveryType === "Courier/Parcel Delivery")
          return "Courier/Parcel Delivery Instructions";
        return "Delivery Procedure";
      default:
        return "Delivery Procedure";
    }
  };

  const handleSubmitContribution = async () => {
    const businessId = getBusinessId(selectedBusiness);

    if (!businessId || !token) {
      Alert.alert(
        "Error",
        "Missing location, instructions, or authentication.",
      );
      setIsSubmitting(false);
      return;
    }

    // Check if we have either written notes or audio
    if (instructionMode === "write" && !notes) {
      Alert.alert("Error", "Please provide written instructions.");
      return;
    }

    if (instructionMode === "record" && !audioUrl) {
      Alert.alert("Error", "Please record or upload audio instructions.");
      return;
    }

    // CHANGE 6: Block submit if any media item is still uploading
    if (mediaItems.some((item) => item.uploading)) {
      Alert.alert("Please wait", "Some media is still uploading.");
      return;
    }

    setIsSubmitting(true);
    try {
      const photos = mediaItems
        .filter((item) => item.type === "image")
        .map((item) => item.url);
      const videos = mediaItems
        .filter((item) => item.type === "video")
        .map((item) => item.url);

      const payload = {
        businessId,
        notes: instructionMode === "write" ? notes : "",
        audioUrl: instructionMode === "record" ? audioUrl : null,
        audioDuration: instructionMode === "record" ? audioDuration : null,
        type: deliveryType,
        category: mapCategoryToBackend(category),
        tags,
        photos,
        videos,
      };

      const response = await fetch(API_ENDPOINTS.CONTRIBUTIONS, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Submission failed.");
      }

      Alert.alert("Success", "Your contribution has been submitted!");
      onComplete();
    } catch (err: any) {
      console.error("Submission Error:", err);
      Alert.alert("Error", `Failed to submit instruction: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Step 1B: Create Business ---
  if (step === "create-business") {
    return (
      <View style={styles.uploadContainer}>
        <SafeAreaView edges={["top"]}>
          <View style={styles.uploadHeader}>
            <Pressable onPress={onBack}>
              <ArrowLeft size={24} color="#1f2937" />
            </Pressable>
            <Text style={styles.uploadTitle}>New Business</Text>
            <View style={{ width: 24 }} />
          </View>
        </SafeAreaView>
        <CreateBusinessForm
          onBusinessCreated={(business) => {
            setSelectedBusiness(business);
            setStep("details");
          }}
          onCancel={onBack}
        />
      </View>
    );
  }
  // --- Step 2: Enter Details ---
  if (step === "details") {
    return (
      <View style={styles.uploadContainer}>
        <SafeAreaView edges={["top"]}>
          <View style={styles.uploadHeader}>
            <Pressable
              onPress={() => {
                if (initialBusiness) {
                  onBack();
                } else {
                  setStep("create-business");
                }
              }}
            >
              <ArrowLeft size={24} color="#1f2937" />
            </Pressable>
            <Text style={styles.uploadTitle}>Add Details</Text>
            <View style={{ width: 24 }} />
          </View>
        </SafeAreaView>

        <ScrollView style={styles.uploadContent}>
          <Text style={styles.selectedBusinessName}>
            {selectedBusiness?.name}
          </Text>

          {/* Delivery Type */}
          <Text style={styles.formLabel}>Delivery Type *</Text>
          <View style={styles.deliveryTypeButtons}>
            <Pressable
              style={[
                styles.deliveryTypeButton,
                deliveryType === "Courier/Parcel Delivery" &&
                  styles.deliveryTypeButtonActive,
              ]}
              onPress={() => setDeliveryType("Courier/Parcel Delivery")}
            >
              <Package
                size={20}
                color={
                  deliveryType === "Courier/Parcel Delivery"
                    ? "#fff"
                    : "#6b7280"
                }
              />
              <Text
                style={[
                  styles.deliveryTypeText,
                  deliveryType === "Courier/Parcel Delivery" &&
                    styles.deliveryTypeTextActive,
                ]}
              >
                Courier/Parcel
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.deliveryTypeButton,
                deliveryType === "Food Delivery" &&
                  styles.deliveryTypeButtonActive,
              ]}
              onPress={() => setDeliveryType("Food Delivery")}
            >
              <UtensilsCrossed
                size={20}
                color={deliveryType === "Food Delivery" ? "#fff" : "#6b7280"}
              />
              <Text
                style={[
                  styles.deliveryTypeText,
                  deliveryType === "Food Delivery" &&
                    styles.deliveryTypeTextActive,
                ]}
              >
                Food
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.deliveryTypeButton,
                deliveryType === "Both" && styles.deliveryTypeButtonActive,
              ]}
              onPress={() => setDeliveryType("Both")}
            >
              <Text
                style={[
                  styles.deliveryTypeText,
                  deliveryType === "Both" && styles.deliveryTypeTextActive,
                ]}
              >
                Both
              </Text>
            </Pressable>
          </View>

          {/* Media Upload */}
          <Text style={styles.formLabel}>
            Media (Optional - {mediaItems.length} total)
          </Text>

          {/* CHANGE 5: Removed global uploadingMedia banner — per-item spinners handle feedback */}

          {/* CHANGE 5: Disable media buttons only when any item is still uploading */}
          <View style={styles.mediaUploadButtons}>
            <Pressable
              style={styles.mediaButton}
              onPress={handlePhotoUpload}
              disabled={mediaItems.some((i) => i.uploading)}
            >
              <Camera size={20} color="#6b7280" />
              <Text style={styles.mediaButtonText}>Gallery</Text>
            </Pressable>

            <Pressable
              style={styles.mediaButton}
              onPress={handleCameraCapture}
              disabled={mediaItems.some((i) => i.uploading)}
            >
              <Camera size={20} color="#6b7280" />
              <Text style={styles.mediaButtonText}>Camera</Text>
            </Pressable>

            <Pressable
              style={styles.mediaButton}
              onPress={handleVideoUpload}
              disabled={mediaItems.some((i) => i.uploading)}
            >
              <Video size={20} color="#6b7280" />
              <Text style={styles.mediaButtonText}>Video</Text>
            </Pressable>
          </View>

          {/* CHANGE 4: Media Preview with per-item spinner overlay */}
          {mediaItems.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.mediaPreviewContainer}
            >
              {mediaItems.map((item, index) => (
                <View key={index} style={styles.mediaPreviewItem}>
                  {item.type === "image" ? (
                    <Image
                      // CHANGE 4: Use localUri for instant preview before Cloudinary URL is ready
                      source={{ uri: item.localUri || item.url }}
                      style={styles.mediaPreviewImage}
                    />
                  ) : (
                    <View style={styles.videoPlaceholder}>
                      <Video size={32} color="#fff" />
                    </View>
                  )}

                  {/* CHANGE 4: Per-item uploading spinner overlay */}
                  {item.uploading && (
                    <View style={styles.mediaUploadingOverlay}>
                      <ActivityIndicator size="small" color="#fff" />
                    </View>
                  )}

                  {/* Only show remove button when not uploading */}
                  {!item.uploading && (
                    <Pressable
                      style={styles.removeMediaButton}
                      onPress={() => removeMediaItem(index)}
                    >
                      <X size={16} color="#fff" />
                    </Pressable>
                  )}
                </View>
              ))}
            </ScrollView>
          )}

          {/* Instructions Type Selection */}
          <Text style={styles.formLabel}>Instructions *</Text>
          <View style={styles.instructionTypeButtons}>
            <Pressable
              style={[
                styles.instructionTypeButton,
                instructionMode === "write" &&
                  styles.instructionTypeButtonActive,
              ]}
              onPress={() => setInstructionMode("write")}
            >
              <Text
                style={[
                  styles.instructionTypeText,
                  instructionMode === "write" &&
                    styles.instructionTypeTextActive,
                ]}
              >
                ✍️ Write
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.instructionTypeButton,
                instructionMode === "record" &&
                  styles.instructionTypeButtonActive,
              ]}
              onPress={() => setInstructionMode("record")}
            >
              <Text
                style={[
                  styles.instructionTypeText,
                  instructionMode === "record" &&
                    styles.instructionTypeTextActive,
                ]}
              >
                🎤 Record
              </Text>
            </Pressable>
          </View>

          {/* Written Instructions */}
          {instructionMode === "write" && (
            <TextInput
              style={styles.notesInput}
              placeholder="Describe parking location, navigation steps, delivery procedures..."
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
            />
          )}

          {/* Audio Recording Instructions */}
          {instructionMode === "record" && (
            <View style={styles.audioSection}>
              {uploadingAudio && (
                <View style={styles.uploadingIndicator}>
                  <ActivityIndicator size="small" color="#2563eb" />
                  <Text style={styles.uploadingText}>Processing Audio</Text>
                </View>
              )}

              <View style={styles.audioButtons}>
                <Pressable
                  style={styles.audioButton}
                  onPress={handleAudioFromStorage}
                  disabled={uploadingAudio || isRecording}
                >
                  <Upload size={20} color="#6b7280" />
                  <Text style={styles.audioButtonText}>Upload Audio</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.audioButton,
                    isRecording && styles.audioButtonRecording,
                  ]}
                  onPress={
                    isRecording ? handleStopRecording : handleStartRecording
                  }
                  disabled={uploadingAudio}
                >
                  <View
                    style={[
                      styles.recordIcon,
                      isRecording && styles.recordIconActive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.audioButtonText,
                      isRecording && styles.audioButtonTextRecording,
                    ]}
                  >
                    {isRecording ? "Stop Recording" : "Record Live"}
                  </Text>
                </Pressable>
              </View>

              {/* Recording Timer */}
              {isRecording && (
                <View style={styles.recordingTimer}>
                  <View style={styles.recordingPulse} />
                  <Text style={styles.recordingTimerText}>
                    Recording: {recordingDuration}s
                  </Text>
                </View>
              )}

              {/* Audio Preview */}
              {audioUrl && (
                <View style={styles.audioPreview}>
                  <View style={styles.audioPreviewHeader}>
                    <Text style={styles.audioPreviewTitle}>
                      🎵 Audio Instruction
                    </Text>
                    <Pressable onPress={handleRemoveAudio}>
                      <X size={20} color="#ef4444" />
                    </Pressable>
                  </View>
                  <View style={styles.audioWaveform}>
                    <Text style={styles.audioFilename}>
                      {audioDuration
                        ? `Duration: ${audioDuration}s`
                        : "Audio ready"}
                    </Text>
                  </View>
                </View>
              )}

              {!audioUrl && !isRecording && (
                <Text style={styles.audioHint}>
                  📝 Record or upload audio instructions for delivery partners
                </Text>
              )}
            </View>
          )}

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* Bottom button with SafeAreaView */}
        <SafeAreaView
          edges={["bottom"]}
          style={styles.fixedBottomButtonContainer}
        >
          <View style={styles.fixedBottomButton}>
            <Pressable
              style={[
                styles.primaryButton,
                ((instructionMode === "write" && !notes) ||
                  (instructionMode === "record" && !audioUrl)) &&
                  styles.primaryButtonDisabled,
              ]}
              onPress={() => {
                if (instructionMode === "write" && notes) {
                  setStep("preview");
                } else if (instructionMode === "record" && audioUrl) {
                  setStep("preview");
                }
              }}
              disabled={
                isSubmitting ||
                (instructionMode === "write" && !notes) ||
                (instructionMode === "record" && !audioUrl)
              }
            >
              <Text style={styles.primaryButtonText}>Preview</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // --- Step 3: Preview ---
  if (step === "preview") {
    const photos = mediaItems.filter((item) => item.type === "image");
    const videos = mediaItems.filter((item) => item.type === "video");

    return (
      <View style={styles.uploadContainer}>
        <SafeAreaView edges={["top"]}>
          <View style={styles.uploadHeader}>
            <Pressable onPress={() => setStep("details")}>
              <ArrowLeft size={24} color="#1f2937" />
            </Pressable>
            <Text style={styles.uploadTitle}>Preview</Text>
            <View style={{ width: 24 }} />
          </View>
        </SafeAreaView>

        <ScrollView style={styles.uploadContent}>
          <Text style={styles.previewLabel}>
            Your contribution will appear like this:
          </Text>

          <View style={styles.contributionCard}>
            <View style={styles.contributionHeader}>
              <View style={styles.contributionUser}>
                <User size={20} color="#2563eb" />
                <View style={{ marginLeft: 10 }}>
                  <Text style={styles.contributionUserName}>
                    {user?.name || "You"}
                  </Text>
                  <Text style={styles.contributionUserLevel}>
                    Level {user?.level || 1}
                  </Text>
                </View>
              </View>
              <View style={styles.deliveryTypeBadges}>
                {(deliveryType === "Courier/Parcel Delivery" ||
                  deliveryType === "Both") && (
                  <Package size={16} color="#2563eb" />
                )}
                {(deliveryType === "Food Delivery" ||
                  deliveryType === "Both") && (
                  <UtensilsCrossed size={16} color="#f59e0b" />
                )}
              </View>
            </View>

            {/* Media Preview in Card */}
            {mediaItems.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.previewMediaContainer}
              >
                {photos.map((item, idx) => (
                  <Image
                    key={`photo-${idx}`}
                    // CHANGE 4: Use localUri as fallback in preview too
                    source={{ uri: item.localUri || item.url }}
                    style={styles.previewMediaImage}
                  />
                ))}
                {videos.map((item, idx) => (
                  <View
                    key={`video-${idx}`}
                    style={styles.previewVideoPlaceholder}
                  >
                    <Video size={32} color="#fff" />
                  </View>
                ))}
              </ScrollView>
            )}

            {/* Show written notes or audio indicator */}
            {instructionMode === "write" && notes && (
              <Text style={styles.contributionNotes}>{notes}</Text>
            )}

            {instructionMode === "record" && audioUrl && (
              <View style={styles.audioPreviewInCard}>
                <Text style={styles.audioPreviewInCardText}>
                  🎵 Audio Instruction
                </Text>
                {audioDuration && (
                  <Text style={styles.audioPreviewDuration}>
                    {audioDuration}s
                  </Text>
                )}
              </View>
            )}

            {tags.length > 0 && (
              <View style={styles.contributionTags}>
                {tags.map((tag, idx) => (
                  <View key={idx} style={styles.smallTag}>
                    <Text style={styles.smallTagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* Bottom button with SafeAreaView */}
        <SafeAreaView
          edges={["bottom"]}
          style={styles.fixedBottomButtonContainer}
        >
          <View style={styles.fixedBottomButton}>
            <Pressable
              style={[
                styles.primaryButton,
                isSubmitting && styles.primaryButtonDisabled,
              ]}
              onPress={handleSubmitContribution}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Upload size={20} color="#fff" />
                  <Text style={[styles.primaryButtonText, { marginLeft: 8 }]}>
                    Submit Contribution
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  typeSelectionButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  typeButton: {
    flex: 1,
    backgroundColor: "#fff",
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#e5e7eb",
    alignItems: "center",
  },
  typeButtonActive: {
    backgroundColor: "#eff6ff",
    borderColor: "#2563eb",
  },
  typeButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6b7280",
  },
  typeButtonTextActive: {
    color: "#2563eb",
    fontWeight: "600",
    fontSize: 13,
  },
  inputField: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    fontSize: 15,
    color: "#1f2937",
    marginBottom: 10,
  },
  coordInputs: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  coordInput: {
    flex: 1,
    marginRight: 10,
  },
  uploadContainer: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  uploadHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  uploadTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1f2937",
    flex: 1,
    textAlign: "center",
  },
  uploadContent: {
    flex: 1,
    padding: 20,
  },
  searchBoxActive: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#2563eb",
  },
  inputActive: {
    marginLeft: 10,
    flex: 1,
    fontSize: 18,
    color: "#1f2937",
  },
  createNewButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#eff6ff",
    paddingVertical: 16,
    borderRadius: 10,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "#2563eb",
    borderStyle: "dashed",
  },
  createNewText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: "600",
    color: "#2563eb",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 12,
  },
  businessSelectCard: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  cardTitle: {
    fontWeight: "700",
    fontSize: 18,
    color: "#1f2937",
  },
  cardText: {
    color: "#6b7280",
    fontSize: 14,
  },
  badge: {
    marginTop: 8,
    color: "#2563eb",
    fontSize: 13,
    fontWeight: "500",
    backgroundColor: "#eff6ff",
    alignSelf: "flex-start",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  emptyText: {
    color: "#6b7280",
    textAlign: "center",
    paddingVertical: 20,
    backgroundColor: "#fff",
    borderRadius: 8,
  },
  errorText: {
    color: "#ef4444",
    textAlign: "center",
    marginBottom: 15,
    fontWeight: "600",
  },
  selectedBusinessName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 24,
    textAlign: "center",
  },
  formLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 12,
    marginTop: 16,
  },
  deliveryTypeButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  deliveryTypeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#e5e7eb",
    gap: 6,
  },
  deliveryTypeButtonActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
  },
  deliveryTypeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6b7280",
  },
  deliveryTypeTextActive: {
    color: "#fff",
  },
  categoryButtons: {
    gap: 8,
    marginBottom: 8,
  },
  categoryButton: {
    backgroundColor: "#fff",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#e5e7eb",
  },
  categoryButtonActive: {
    backgroundColor: "#eff6ff",
    borderColor: "#2563eb",
  },
  categoryButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6b7280",
    textAlign: "center",
  },
  categoryButtonTextActive: {
    color: "#2563eb",
    fontWeight: "600",
  },
  uploadingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#eff6ff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  uploadingText: {
    marginLeft: 10,
    fontSize: 14,
    color: "#2563eb",
    fontWeight: "600",
  },
  mediaUploadButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  mediaButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f9fafb",
    paddingVertical: 16,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#e5e7eb",
    borderStyle: "dashed",
    gap: 6,
  },
  mediaButtonText: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  mediaPreviewContainer: {
    marginBottom: 16,
  },
  mediaPreviewItem: {
    marginRight: 12,
    position: "relative",
  },
  mediaPreviewImage: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: "#e5e7eb",
  },
  videoPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: "#374151",
    alignItems: "center",
    justifyContent: "center",
  },
  removeMediaButton: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "#ef4444",
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  // CHANGE 7: New style for per-item upload overlay spinner
  mediaUploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  notesInput: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    fontSize: 15,
    color: "#1f2937",
    minHeight: 120,
    marginBottom: 8,
  },
  tagSuggestions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 24,
  },
  tagSuggestion: {
    backgroundColor: "#f9fafb",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  tagSuggestionActive: {
    backgroundColor: "#eff6ff",
    borderColor: "#2563eb",
  },
  tagSuggestionText: {
    fontSize: 14,
    color: "#6b7280",
  },
  tagSuggestionTextActive: {
    color: "#2563eb",
    fontWeight: "600",
  },
  primaryButton: {
    backgroundColor: "#2563eb",
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 8,
  },
  primaryButtonDisabled: {
    backgroundColor: "#93c5fd",
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  fixedBottomButtonContainer: {
    backgroundColor: "#f9fafb",
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
  },
  fixedBottomButton: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  previewLabel: {
    fontSize: 16,
    color: "#6b7280",
    marginBottom: 16,
    textAlign: "center",
  },
  contributionCard: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  contributionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  contributionUser: {
    flexDirection: "row",
    alignItems: "center",
  },
  contributionUserName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
  },
  contributionUserLevel: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
  },
  deliveryTypeBadges: {
    flexDirection: "row",
    gap: 8,
  },
  previewMediaContainer: {
    marginBottom: 12,
  },
  previewMediaImage: {
    width: 120,
    height: 120,
    borderRadius: 10,
    marginRight: 8,
    backgroundColor: "#e5e7eb",
  },
  previewVideoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 10,
    marginRight: 8,
    backgroundColor: "#374151",
    alignItems: "center",
    justifyContent: "center",
  },
  contributionNotes: {
    fontSize: 15,
    color: "#374151",
    lineHeight: 22,
    marginBottom: 12,
  },
  contributionTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  smallTag: {
    backgroundColor: "#eff6ff",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  smallTagText: {
    fontSize: 12,
    color: "#1e40af",
  },
  instructionTypeButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  instructionTypeButton: {
    flex: 1,
    backgroundColor: "#fff",
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#e5e7eb",
    alignItems: "center",
  },
  instructionTypeButtonActive: {
    backgroundColor: "#eff6ff",
    borderColor: "#2563eb",
  },
  instructionTypeText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6b7280",
  },
  instructionTypeTextActive: {
    color: "#2563eb",
  },
  audioSection: {
    marginBottom: 16,
  },
  audioButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  audioButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f9fafb",
    paddingVertical: 16,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#e5e7eb",
    gap: 6,
  },
  audioButtonRecording: {
    backgroundColor: "#fee2e2",
    borderColor: "#ef4444",
  },
  audioButtonText: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  audioButtonTextRecording: {
    color: "#ef4444",
    fontWeight: "600",
  },
  recordIcon: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#ef4444",
  },
  recordIconActive: {
    backgroundColor: "#dc2626",
  },
  recordingTimer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fee2e2",
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  recordingPulse: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#ef4444",
  },
  recordingTimerText: {
    fontSize: 14,
    color: "#ef4444",
    fontWeight: "600",
  },
  audioPreview: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 12,
  },
  audioPreviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  audioPreviewTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1f2937",
  },
  audioWaveform: {
    backgroundColor: "#f9fafb",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  audioFilename: {
    fontSize: 13,
    color: "#6b7280",
  },
  audioHint: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    fontStyle: "italic",
    paddingVertical: 20,
    backgroundColor: "#f9fafb",
    borderRadius: 8,
  },
  audioPreviewInCard: {
    backgroundColor: "#eff6ff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  audioPreviewInCardText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2563eb",
  },
  audioPreviewDuration: {
    fontSize: 12,
    color: "#6b7280",
  },
});