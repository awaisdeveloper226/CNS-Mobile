// app/instruction/[instructionId].tsx

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  ActivityIndicator,
  Pressable,
  Modal,
  Dimensions,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Package,
  UtensilsCrossed,
  User,
  Video as VideoIcon,
  X,
  Play,
  Pause,
  Volume2,
  Send,
  MessageCircle,
} from "lucide-react-native";
import { Video, Audio } from "expo-av";
import Slider from "@react-native-community/slider";
import { API_ENDPOINTS } from "../../constants/network";
import { Contribution } from "../Detail/BusinessDetailScreen.types";
import useAuth from "../../hooks/useAuth";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

/* -------------------------------------------------------------------------- */
/* COMMENT TYPES                                                               */
/* -------------------------------------------------------------------------- */

interface Comment {
  id: string;
  instructionId: string;
  userId?: string;
  userName: string;
  userLevel: number;
  text: string;
  timestamp: string | Date;
}

/* -------------------------------------------------------------------------- */
/* MAIN SCREEN                                                                 */
/* -------------------------------------------------------------------------- */

export default function InstructionDetailScreen() {
  const router = useRouter();

  const { instructionId, businessId } = useLocalSearchParams<{
    instructionId: string;
    businessId: string;
  }>();

  const { token, user } = useAuth();

  const [instruction, setInstruction] = useState<Contribution | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Media states
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [videoPlayerVisible, setVideoPlayerVisible] = useState(false);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState<string | null>(null);

  // Audio states
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioPosition, setAudioPosition] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);

  // Comment states
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleBack = () => {
    router.back();
  };

  /* ------------------------------ FETCH INSTRUCTION ----------------------------- */

  useEffect(() => {
    const fetchInstruction = async () => {
      if (!instructionId) {
        setLoading(false);
        setError("Invalid instruction ID provided.");
        return;
      }
      try {
        setLoading(true);
        const url = API_ENDPOINTS.CONTRIBUTION_DETAIL(instructionId);
        const res = await fetch(url);
        const data = await res.json();

        if (!res.ok)
          throw new Error(
            data.message || "Failed to fetch instruction details.",
          );

        setInstruction(data);
        setError(null);

        if (data.audioUrl) {
          try {
            const { sound: newSound } = await Audio.Sound.createAsync(
              { uri: data.audioUrl },
              { shouldPlay: false, rate: 1.0, shouldCorrectPitch: true },
              onPlaybackStatusUpdate,
            );
            setSound(newSound);
          } catch (audioErr) {
            console.error("Audio metadata error:", audioErr);
          }
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchInstruction();
  }, [instructionId]);

  /* ------------------------------ FETCH COMMENTS ----------------------------- */

  useEffect(() => {
    const fetchComments = async () => {
      if (!instructionId) return;

      try {
        setCommentsLoading(true);
        const res = await fetch(
          API_ENDPOINTS.INSTRUCTION_COMMENTS(instructionId),
        );
        const data = await res.json();

        if (!res.ok)
          throw new Error(data.message || "Failed to load comments.");

        setComments(data);
        setCommentsError(null);
      } catch (err: any) {
        console.error("Fetch Comments Error:", err);
        setCommentsError(err.message);
      } finally {
        setCommentsLoading(false);
      }
    };

    fetchComments();
  }, [instructionId]);

  /* ------------------------------ CLEANUP AUDIO ----------------------------- */

  useEffect(() => {
    return () => {
      if (sound) sound.unloadAsync();
    };
  }, [sound]);

  /* ------------------------------ AUDIO HANDLERS ----------------------------- */

  const loadAudio = async (audioUrl: string) => {
    try {
      setIsLoadingAudio(true);
      if (sound) await sound.unloadAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: true, rate: playbackRate, shouldCorrectPitch: true },
        onPlaybackStatusUpdate,
      );

      setSound(newSound);
      return newSound;
    } catch (error) {
      console.error("Error loading audio:", error);
      return null;
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const onPlaybackStatusUpdate = (status: any) => {
    if (status.isLoaded) {
      setAudioPosition(status.positionMillis);
      setAudioDuration(status.durationMillis || 0);
      setIsPlaying(status.isPlaying);
      if (status.didJustFinish) {
        setIsPlaying(false);
        setAudioPosition(0);
      }
    }
  };

  const togglePlayPause = async () => {
    try {
      if (!sound) {
        if (instruction?.audioUrl) await loadAudio(instruction.audioUrl);
        return;
      }
      const status: any = await sound.getStatusAsync();
      if (!status.isLoaded) return;

      if (isPlaying) {
        await sound.pauseAsync();
      } else {
        if (status.positionMillis === status.durationMillis)
          await sound.setPositionAsync(0);
        await sound.playAsync();
      }
    } catch (error) {
      console.error("Playback toggle error:", error);
    }
  };

  const changePlaybackRate = async (rate: number) => {
    setPlaybackRate(rate);
    if (sound) await sound.setRateAsync(rate, true);
  };

  const onSliderValueChange = async (value: number) => {
    if (sound) await sound.setPositionAsync(value * audioDuration);
  };

  /* ------------------------------ COMMENT HANDLERS ----------------------------- */

  const handleSubmitComment = async () => {
    if (!token || !user) {
      alert("Please login to comment.");
      return;
    }

    if (!commentText.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(
        API_ENDPOINTS.INSTRUCTION_COMMENTS(instructionId!),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text: commentText.trim() }),
        },
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to post comment.");

      setComments((prev) => [data, ...prev]);
      setCommentText("");
    } catch (err: any) {
      console.error("Post Comment Error:", err);
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------ FORMATTERS ----------------------------- */

  const formatTime = (millis: number) => {
    const totalSeconds = Math.floor(millis / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const formatDate = (dateString?: string | Date) => {
    if (!dateString) return "Recently";
    try {
      const date = new Date(dateString);
      return isNaN(date.getTime())
        ? "Recently"
        : date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
    } catch (e) {
      return "Recently";
    }
  };

  /* ------------------------------ EARLY RETURNS ----------------------------- */

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading instruction...</Text>
      </View>
    );

  if (error || !instruction)
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          {error || "Instruction not found."}
        </Text>
        <Pressable onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );

  const allPhotos = instruction.photos ?? [];
  const allVideos = instruction.videos ?? [];
  const hasMedia = allPhotos.length > 0 || allVideos.length > 0;
  const hasAudio = !!instruction.audioUrl;

  /* ------------------------------ RENDER ----------------------------- */

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* Header */}
        <View style={styles.screenHeader}>
          <Pressable onPress={handleBack} style={styles.headerButton}>
            <ArrowLeft size={24} color="#1f2937" />
          </Pressable>
          <Text style={styles.headerTitle}>Instruction Details</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16 }}>
          {/* User Info */}
          <View style={styles.header}>
            <View style={styles.userContainer}>
              <User size={24} color="#2563eb" />
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.userName}>
                  {instruction.userName || "Anonymous Contributor"}
                </Text>
                <Text style={styles.userLevel}>
                  Level {instruction.userLevel || 1}
                </Text>
              </View>
            </View>
          </View>

          {/* Media */}
          {hasMedia && (
            <View style={styles.mediaSection}>
              <Text style={styles.mediaSectionTitle}>Media</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.mediaContainer}
              >
                {allPhotos.map((url, i) => (
                  <TouchableOpacity
                    key={`photo-${i}`}
                    style={styles.mediaWrapper}
                    onPress={() => {
                      setSelectedImageIndex(i);
                      setImageViewerVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Image
                      source={{ uri: url }}
                      style={styles.media}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>
                ))}
                {allVideos.map((url, i) => (
                  <TouchableOpacity
                    key={`video-${i}`}
                    style={styles.mediaWrapper}
                    onPress={() => {
                      setSelectedVideoUrl(url);
                      setVideoPlayerVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[styles.media, styles.videoThumbnailContainer]}
                    >
                      <View style={styles.videoOverlay}>
                        <View style={styles.playButton}>
                          <VideoIcon size={32} color="#fff" />
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Info Block */}
          <View style={styles.infoBlock}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Delivery Type</Text>
              <View style={styles.badges}>
                {(instruction.type === "Courier/Parcel Delivery" ||
                  instruction.type === "Both") && (
                  <Package size={18} color="#2563eb" />
                )}
                {(instruction.type === "Food Delivery" ||
                  instruction.type === "Both") && (
                  <UtensilsCrossed size={18} color="#f59e0b" />
                )}
                <Text style={styles.infoValue}>{instruction.type}</Text>
              </View>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Date Added</Text>
              <Text style={styles.infoValue}>
                {formatDate(instruction.timestamp)}
              </Text>
            </View>
          </View>

          {/* Audio */}
          {hasAudio && (
            <View style={styles.audioBlock}>
              <View style={styles.audioHeader}>
                <Volume2 size={20} color="#2563eb" />
                <Text style={styles.audioTitle}>Audio Instruction</Text>
              </View>
              <View style={styles.audioPlayer}>
                <TouchableOpacity
                  style={styles.audioPlayButton}
                  onPress={togglePlayPause}
                  disabled={isLoadingAudio}
                >
                  {isLoadingAudio ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : isPlaying ? (
                    <Pause size={24} color="#fff" fill="#fff" />
                  ) : (
                    <Play size={24} color="#fff" fill="#fff" />
                  )}
                </TouchableOpacity>
                <View style={styles.audioInfo}>
                  <Slider
                    style={{ width: "100%", height: 40 }}
                    minimumValue={0}
                    maximumValue={1}
                    value={
                      audioDuration > 0 ? audioPosition / audioDuration : 0
                    }
                    onSlidingComplete={onSliderValueChange}
                    minimumTrackTintColor="#2563eb"
                    maximumTrackTintColor="#e5e7eb"
                    thumbTintColor="#2563eb"
                  />
                  <View style={styles.audioTimeContainer}>
                    <Text style={styles.audioTime}>
                      {formatTime(audioPosition)}
                    </Text>
                    <Text style={styles.audioTime}>
                      {audioDuration ? formatTime(audioDuration) : "--:--"}
                    </Text>
                  </View>
                  <View style={styles.speedContainer}>
                    {[1.0, 1.5, 2.0].map((rate) => (
                      <TouchableOpacity
                        key={rate}
                        style={[
                          styles.speedButton,
                          playbackRate === rate && styles.activeSpeedButton,
                        ]}
                        onPress={() => changePlaybackRate(rate)}
                      >
                        <Text
                          style={[
                            styles.speedText,
                            playbackRate === rate && styles.activeSpeedText,
                          ]}
                        >
                          {rate}x
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* Notes */}
          {instruction.notes && instruction.notes.trim() !== "" && (
            <View style={styles.notesBlock}>
              <Text style={styles.notesTitle}>Written Instructions:</Text>
              <Text style={styles.notes}>{instruction.notes}</Text>
            </View>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* COMMENTS SECTION                                                  */}
          {/* ---------------------------------------------------------------- */}
          <View style={styles.commentsSection}>
            <View style={styles.commentsSectionHeader}>
              <MessageCircle size={20} color="#1f2937" />
              <Text style={styles.commentsSectionTitle}>
                Comments ({comments.length})
              </Text>
            </View>

            {/* Comment Input */}
            <View style={styles.commentInputContainer}>
              <TextInput
                style={styles.commentInput}
                placeholder="Add a comment..."
                placeholderTextColor="#9ca3af"
                value={commentText}
                onChangeText={setCommentText}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                onPress={handleSubmitComment}
                disabled={submitting || !commentText.trim()}
                style={[
                  styles.commentSendButton,
                  (!commentText.trim() || submitting) &&
                    styles.commentSendButtonDisabled,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Send size={16} color="#fff" />
                )}
              </TouchableOpacity>
            </View>

            {/* Comments List */}
            {commentsLoading ? (
              <View style={styles.commentsLoading}>
                <ActivityIndicator size="small" color="#2563eb" />
                <Text style={styles.commentsLoadingText}>
                  Loading comments...
                </Text>
              </View>
            ) : commentsError ? (
              <Text style={styles.commentsErrorText}>{commentsError}</Text>
            ) : comments.length === 0 ? (
              <Text style={styles.commentsEmptyText}>
                No comments yet. Be the first!
              </Text>
            ) : (
              comments.map((item) => (
                <View key={item.id} style={styles.commentCard}>
                  <View style={styles.commentHeader}>
                    <User size={16} color="#2563eb" />
                    <View style={{ marginLeft: 8, flex: 1 }}>
                      <Text style={styles.commentUserName}>
                        {item.userName}
                      </Text>
                      <Text style={styles.commentUserLevel}>
                        Level {item.userLevel}
                      </Text>
                    </View>
                    <Text style={styles.commentDate}>
                      {formatDate(item.timestamp)}
                    </Text>
                  </View>
                  <Text style={styles.commentText}>{item.text}</Text>
                </View>
              ))
            )}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* Image Viewer Modal */}
        <Modal
          visible={imageViewerVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setImageViewerVisible(false)}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Photo {selectedImageIndex + 1} of {allPhotos.length}
              </Text>
              <TouchableOpacity
                onPress={() => setImageViewerVisible(false)}
                style={styles.closeButton}
              >
                <X size={28} color="#fff" />
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: selectedImageIndex * SCREEN_WIDTH, y: 0 }}
              onMomentumScrollEnd={(e) =>
                setSelectedImageIndex(
                  Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH),
                )
              }
            >
              {allPhotos.map((url, index) => (
                <View key={index} style={styles.imageViewerPage}>
                  <Image
                    source={{ uri: url }}
                    style={styles.fullImage}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        </Modal>

        {/* Video Player Modal */}
        <Modal
          visible={videoPlayerVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setVideoPlayerVisible(false)}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Video Player</Text>
              <TouchableOpacity
                onPress={() => setVideoPlayerVisible(false)}
                style={styles.closeButton}
              >
                <X size={28} color="#fff" />
              </TouchableOpacity>
            </View>
            <View style={styles.videoPlayerContainer}>
              {selectedVideoUrl && (
                <Video
                  source={{ uri: selectedVideoUrl }}
                  style={styles.videoPlayer}
                  useNativeControls
                  resizeMode="contain"
                  shouldPlay
                  isLooping
                />
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

/* -------------------------------------------------------------------------- */
/* STYLES                                                                      */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  loadingText: { marginTop: 10, color: "#6b7280", fontSize: 16 },
  errorText: {
    fontSize: 18,
    color: "#ef4444",
    fontWeight: "600",
    textAlign: "center",
  },
  backButton: {
    marginTop: 20,
    padding: 10,
    backgroundColor: "#2563eb",
    borderRadius: 8,
  },
  backButtonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  screenHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  headerButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#1f2937" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
  },
  userContainer: { flexDirection: "row", alignItems: "center" },
  userName: { fontSize: 18, fontWeight: "700", color: "#1f2937" },
  userLevel: { fontSize: 14, color: "#6b7280" },
  badges: { flexDirection: "row", gap: 5, alignItems: "center" },
  infoBlock: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  infoLabel: { fontSize: 15, fontWeight: "600", color: "#6b7280" },
  infoValue: { fontSize: 15, color: "#1f2937" },
  notesBlock: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  notesTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 8,
  },
  notes: { fontSize: 16, lineHeight: 24, color: "#374151" },
  mediaContainer: { marginBottom: 16 },
  mediaSection: {
    marginBottom: 20,
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  mediaSectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 12,
  },
  mediaWrapper: { marginRight: 12, position: "relative" },
  media: {
    width: 240,
    height: 240,
    borderRadius: 12,
    backgroundColor: "#e5e7eb",
  },
  videoThumbnailContainer: { position: "relative", overflow: "hidden" },
  videoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(37, 99, 235, 0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  audioBlock: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  audioHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  audioTitle: { fontSize: 16, fontWeight: "700", color: "#1f2937" },
  audioPlayer: { flexDirection: "row", alignItems: "center", gap: 16 },
  audioPlayButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#2563eb",
    justifyContent: "center",
    alignItems: "center",
  },
  audioInfo: { flex: 1 },
  audioTimeContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -8,
  },
  audioTime: { fontSize: 12, color: "#6b7280", fontWeight: "500" },
  speedContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 8,
  },
  speedButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#f3f4f6",
  },
  activeSpeedButton: { backgroundColor: "#2563eb" },
  speedText: { fontSize: 12, fontWeight: "600", color: "#374151" },
  activeSpeedText: { color: "#fff" },
  modalContainer: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.95)" },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#fff" },
  closeButton: { padding: 8 },
  imageViewerPage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT - 150,
    justifyContent: "center",
    alignItems: "center",
  },
  fullImage: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT - 150 },
  videoPlayerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  videoPlayer: { width: SCREEN_WIDTH, height: SCREEN_WIDTH * (9 / 16) },

  // ---- Comments ----
  commentsSection: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 20,
  },
  commentsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  commentsSectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937",
  },
  commentInputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    marginBottom: 16,
  },
  commentInput: {
    flex: 1,
    backgroundColor: "#f3f4f6",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: "#1f2937",
    maxHeight: 100,
  },
  commentSendButton: {
    backgroundColor: "#2563eb",
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  commentSendButtonDisabled: { backgroundColor: "#93c5fd" },
  commentsLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
  },
  commentsLoadingText: { color: "#6b7280", fontSize: 14 },
  commentsErrorText: {
    color: "#ef4444",
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 12,
  },
  commentsEmptyText: {
    color: "#9ca3af",
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 16,
  },
  commentCard: {
    backgroundColor: "#f9fafb",
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#f3f4f6",
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  commentUserName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1f2937",
  },
  commentUserLevel: {
    fontSize: 11,
    color: "#6b7280",
  },
  commentDate: {
    fontSize: 11,
    color: "#9ca3af",
  },
  commentText: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
  },
});
