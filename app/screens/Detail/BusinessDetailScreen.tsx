// screens/Detail/BusinessDetailScreen.tsx

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  Linking,
  Platform,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import {
  ArrowLeft,
  MapPin,
  Building,
  CheckCircle,
  Package,
  UtensilsCrossed,
  User,
  ThumbsUp,
  ThumbsDown,
  Plus,
  ClipboardList,
  Navigation,
  X,
  Mic,
  Clock,
} from "lucide-react-native";
import { Business, Contribution } from "./BusinessDetailScreen.types";
import { API_ENDPOINTS } from "../../constants/network";
import useAuth from "../../hooks/useAuth";

/* -------------------------------------------------------------------------- */
/* 🔑 REPLACE THIS WITH YOUR GOOGLE MAPS EMBED API KEY                        */
/* Get one at: https://console.cloud.google.com                               */
/* Enable "Maps Embed API" then create an API Key under Credentials           */
/* -------------------------------------------------------------------------- */
const GOOGLE_MAPS_EMBED_API_KEY = "AIzaSyCU3bIIYCB3jNeMFZGz-UIgmj5Hj78z82g";

/* -------------------------------------------------------------------------- */
/* MAP MODAL                                                                   */
/* -------------------------------------------------------------------------- */

interface MapModalProps {
  visible: boolean;
  address: string;
  businessName: string;
  onClose: () => void;
}

const MapModal: React.FC<MapModalProps> = ({
  visible,
  address,
  businessName,
  onClose,
}) => {
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState(false);

  // Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setMapLoading(true);
      setMapError(false);
    }
  }, [visible]);

  const encodedAddress = encodeURIComponent(address);

  /**
   * THE FIX:
   * Google Maps Embed API requires an <iframe> — it cannot be loaded as a
   * direct WebView URL.  We solve this by injecting a full HTML page as the
   * WebView source, which contains the iframe pointing to the Embed API.
   * This bypasses the "must be used in an iframe" restriction entirely.
   */
  const mapHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          html, body { width: 100%; height: 100%; overflow: hidden; }
          iframe { width: 100%; height: 100%; border: 0; display: block; }
        </style>
      </head>
      <body>
        <iframe
          src="https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_EMBED_API_KEY}&q=${encodedAddress}&zoom=16"
          allowfullscreen
          referrerpolicy="no-referrer-when-downgrade"
        ></iframe>
      </body>
    </html>
  `;

  const openInNativeMaps = () => {
    const query = encodeURIComponent(address);
    const url =
      Platform.OS === "ios" ? `maps://?q=${query}` : `geo:0,0?q=${query}`;

    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(url);
        }
        return Linking.openURL(
          `https://www.google.com/maps/search/?api=1&query=${query}`,
        );
      })
      .catch(() => Alert.alert("Error", "Could not open maps application."));
  };

  /**
   * Intercept navigation requests inside the WebView.
   * Allow the iframe src to load; block any deep-link redirects.
   */
  const handleShouldStartLoadWithRequest = useCallback(
    (request: { url: string }) => {
      const { url } = request;

      // Block intent:// scheme — Android deep links the WebView can't open
      if (url.startsWith("intent://")) {
        const fallbackMatch = url.match(/S\.browser_fallback_url=([^&;]+)/);
        if (fallbackMatch) {
          const fallback = decodeURIComponent(fallbackMatch[1]);
          Linking.openURL(fallback).catch(() => {});
        }
        return false;
      }

      // Intercept Google Maps / Apple Maps app redirects
      if (
        url.includes("maps.app.goo.gl") ||
        url.startsWith("comgooglemaps://") ||
        url.startsWith("maps://")
      ) {
        Linking.openURL(url).catch(() => {});
        return false;
      }

      return true;
    },
    [],
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={mapStyles.container}>
        <StatusBar barStyle="dark-content" />

        {/* Header */}
        <SafeAreaView edges={["top"]} style={mapStyles.headerSafeArea}>
          <View style={mapStyles.header}>
            <View style={mapStyles.headerLeft}>
              <View style={mapStyles.headerIconWrap}>
                <Navigation size={16} color="#2563eb" />
              </View>
              <View style={mapStyles.headerTextWrap}>
                <Text style={mapStyles.headerTitle} numberOfLines={1}>
                  {businessName}
                </Text>
                <Text style={mapStyles.headerSubtitle} numberOfLines={1}>
                  {address}
                </Text>
              </View>
            </View>

            <View style={mapStyles.headerActions}>
              <Pressable
                onPress={onClose}
                style={mapStyles.closeButton}
                android_ripple={{
                  color: "#e5e7eb",
                  borderless: true,
                  radius: 20,
                }}
              >
                <X size={18} color="#6b7280" />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>

        {/* Loading overlay */}
        {mapLoading && !mapError && (
          <View style={mapStyles.loadingOverlay}>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={mapStyles.loadingText}>Loading map…</Text>
          </View>
        )}

        {/* Error state */}
        {mapError && (
          <View style={mapStyles.errorOverlay}>
            <MapPin size={48} color="#d1d5db" />
            <Text style={mapStyles.errorTitle}>Map unavailable</Text>
            <Text style={mapStyles.errorSubtitle}>
              Tap "Open in Maps" above to navigate
            </Text>
            <Pressable style={mapStyles.errorButton} onPress={openInNativeMaps}>
              <Navigation size={16} color="#fff" />
              <Text style={mapStyles.errorButtonText}>Open in Maps App</Text>
            </Pressable>
          </View>
        )}

        {/* Google Maps — loaded via HTML iframe to satisfy Embed API requirement */}
        {!mapError && (
          <WebView
            // ✅ KEY CHANGE: use `html` source instead of `uri`
            source={{ html: mapHtml }}
            style={mapStyles.webview}
            onLoadStart={() => setMapLoading(true)}
            onLoadEnd={() => setMapLoading(false)}
            onError={() => {
              setMapLoading(false);
              setMapError(true);
            }}
            onHttpError={() => {
              setMapLoading(false);
              setMapError(true);
            }}
            onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState={false}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mixedContentMode="compatibility"
            allowsFullscreenVideo={false}
            // Allow the WebView to load the Google Maps iframe origin
            originWhitelist={["*"]}
            injectedJavaScript={`
              window.onerror = function() { return true; };
              true;
            `}
          />
        )}
      </View>
    </Modal>
  );
};

const mapStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  headerSafeArea: {
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  headerIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1f2937",
  },
  headerSubtitle: {
    fontSize: 11,
    color: "#6b7280",
    marginTop: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  openMapsButton: {
    backgroundColor: "#eff6ff",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  openMapsButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#2563eb",
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#f9fafb",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  loadingText: {
    marginTop: 12,
    color: "#6b7280",
    fontSize: 14,
  },
  errorOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#374151",
    marginTop: 16,
  },
  errorSubtitle: {
    fontSize: 14,
    color: "#6b7280",
    marginTop: 6,
    textAlign: "center",
  },
  errorButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    marginTop: 24,
  },
  errorButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
});

/* -------------------------------------------------------------------------- */
/* CONTRIBUTION CARD                                                           */
/* -------------------------------------------------------------------------- */

interface ContributionDisplayProps {
  contrib: Contribution;
  currentUserId?: string;
  onVote: (contributionId: string, type: "like" | "dislike") => Promise<void>;
  onPress: (contribution: Contribution) => void;
  onComment: (contributionId: string) => void;
}

const ContributionDisplay: React.FC<ContributionDisplayProps> = ({
  contrib,
  currentUserId,
  onVote,
  onPress,
  onComment,
}) => {
  const [isVoting, setIsVoting] = useState(false);

  const safeId = String(contrib.id || contrib._id || "");
  const userVote = contrib.votedUsers?.find((v) => v.userId === currentUserId);
  const isLikedByUser = userVote?.voteType === "like";
  const isDislikedByUser = userVote?.voteType === "dislike";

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
    } catch {
      return "Recently";
    }
  };

  const handleVotePress = async (type: "like" | "dislike") => {
    if (isVoting) return;
    if (!safeId) {
      Alert.alert("Error", "Invalid contribution ID");
      return;
    }
    setIsVoting(true);
    try {
      await onVote(safeId, type);
    } finally {
      setIsVoting(false);
    }
  };

  const deliveryTypeLabel =
    contrib.type === "Both"
      ? "Courier & Food"
      : contrib.type === "Courier/Parcel Delivery"
        ? "Courier"
        : contrib.type === "Food Delivery"
          ? "Food"
          : contrib.type || "";

  return (
    <Pressable
      style={({ pressed }) => [
        styles.contributionCard,
        pressed && styles.contributionCardPressed,
      ]}
      onPress={() => onPress(contrib)}
      android_ripple={{ color: "#f3f4f6" }}
    >
      {/* Top row */}
      <View style={styles.contributionHeader}>
        <View style={styles.avatarWrap}>
          <User size={16} color="#fff" />
        </View>
        <View style={styles.contributionUserInfo}>
          <Text style={styles.contributionUserName}>
            {contrib.userName || "Anonymous User"}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.levelBadge}>
              <Text style={styles.levelBadgeText}>
                Lvl {contrib.userLevel || 1}
              </Text>
            </View>
            {deliveryTypeLabel ? (
              <View style={styles.typePill}>
                {(contrib.type === "Courier/Parcel Delivery" ||
                  contrib.type === "Both") && (
                  <Package size={11} color="#3b82f6" />
                )}
                {(contrib.type === "Food Delivery" ||
                  contrib.type === "Both") && (
                  <UtensilsCrossed size={11} color="#f59e0b" />
                )}
                <Text style={styles.typePillText}>{deliveryTypeLabel}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <Text style={styles.dateText}>{formatDate(contrib.timestamp)}</Text>
      </View>

      {/* Notes */}
      {contrib.notes && contrib.notes.trim() !== "" && (
        <Text style={styles.contributionNotes} numberOfLines={3}>
          {contrib.notes}
        </Text>
      )}

      {/* Audio preview */}
      {(contrib as any).audioUrl && (
        <View style={styles.audioPreviewInCard}>
          <Mic size={14} color="#2563eb" />
          <Text style={styles.audioPreviewInCardText}>Audio Instruction</Text>
          {(contrib as any).audioDuration && (
            <View style={styles.audioDurationBadge}>
              <Clock size={11} color="#6b7280" />
              <Text style={styles.audioPreviewDuration}>
                {(contrib as any).audioDuration}s
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Footer */}
      <View style={styles.contributionFooter}>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            handleVotePress("like");
          }}
          disabled={isVoting}
          style={[
            styles.voteButton,
            isLikedByUser && styles.voteButtonLikeActive,
            isVoting && styles.disabledButton,
          ]}
        >
          <ThumbsUp size={14} color={isLikedByUser ? "#fff" : "#2563eb"} />
          <Text
            style={[
              styles.voteButtonText,
              { color: isLikedByUser ? "#fff" : "#2563eb" },
            ]}
          >
            {contrib.likes || 0}
          </Text>
        </Pressable>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            handleVotePress("dislike");
          }}
          disabled={isVoting}
          style={[
            styles.voteButton,
            isDislikedByUser && styles.voteButtonDislikeActive,
            isVoting && styles.disabledButton,
          ]}
        >
          <ThumbsDown size={14} color={isDislikedByUser ? "#fff" : "#9ca3af"} />
          <Text
            style={[
              styles.voteButtonText,
              { color: isDislikedByUser ? "#fff" : "#9ca3af" },
            ]}
          >
            {contrib.dislikes || 0}
          </Text>
        </Pressable>

        <View style={{ flex: 1 }} />
      </View>
    </Pressable>
  );
};

/* -------------------------------------------------------------------------- */
/* BUSINESS DETAIL SCREEN                                                      */
/* -------------------------------------------------------------------------- */

interface BusinessDetailScreenProps {
  business: Business;
  onBack: () => void;
  onAddInstructions: () => void;
  onViewInstruction: (instructionId: string, businessId: string) => void;
  onViewComments: (instructionId: string) => void;
}

export default function BusinessDetailScreen({
  business,
  onBack,
  onAddInstructions,
  onViewInstruction,
  onViewComments,
}: BusinessDetailScreenProps) {
  const { token, user } = useAuth();

  const [detailedBusiness, setDetailedBusiness] = useState<Business | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);

  const businessId = useMemo(
    () => business.id || business._id,
    [business.id, business._id],
  );

  useEffect(() => {
    const fetchDetails = async () => {
      if (!businessId) {
        setError("Invalid business ID");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await fetch(API_ENDPOINTS.BUSINESS_DETAIL(businessId));

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.message || "Failed to load business");
        }

        const data: Business = await response.json();
        setDetailedBusiness(data);
      } catch (err: any) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [businessId]);

  const handleContributionPress = (contribution: Contribution) => {
    const instructionId = contribution.id || contribution._id;
    if (instructionId && businessId) {
      onViewInstruction(String(instructionId), String(businessId));
    } else {
      Alert.alert("Error", "Cannot find instruction ID.");
    }
  };

  const handleVote = async (
    contributionId: string,
    type: "like" | "dislike",
  ) => {
    if (!token || !user) {
      Alert.alert("Login required", "Please login to vote");
      return;
    }

    const endpoint =
      type === "like"
        ? API_ENDPOINTS.CONTRIBUTION_LIKE(contributionId)
        : API_ENDPOINTS.CONTRIBUTION_DISLIKE(contributionId);

    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message);

      setDetailedBusiness((prev) =>
        prev
          ? {
              ...prev,
              contributions: prev.contributions?.map((c) =>
                (c.id || c._id) === contributionId
                  ? {
                      ...c,
                      likes: data.likes,
                      dislikes: data.dislikes,
                      votedUsers: data.votedUsers,
                    }
                  : c,
              ),
            }
          : prev,
      );
    } catch (err: any) {
      Alert.alert("Vote failed", err.message);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centeredFill]}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading details…</Text>
      </View>
    );
  }

  if (!detailedBusiness) {
    return (
      <View style={[styles.screen, styles.centeredFill]}>
        <ClipboardList size={52} color="#d1d5db" />
        <Text style={styles.errorStateTitle}>
          {error || "Failed to load business"}
        </Text>
        <Pressable onPress={onBack} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const contributions = detailedBusiness.contributions ?? [];

  return (
    <View style={styles.screen}>
      {/* Map Modal */}
      <MapModal
        visible={showMap}
        address={detailedBusiness.address}
        businessName={detailedBusiness.name}
        onClose={() => setShowMap(false)}
      />

      {/* Header */}
      <SafeAreaView edges={["top"]} style={styles.headerSafe}>
        <View style={styles.header}>
          <Pressable onPress={onBack} style={styles.backButton}>
            <ArrowLeft size={22} color="#1f2937" />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {detailedBusiness.name}
          </Text>
          <View style={{ width: 38 }} />
        </View>
      </SafeAreaView>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{error}</Text>
          </View>
        )}

        {/* Business info card */}
        <View style={styles.infoCard}>
          {/* Name & verified */}
          <View style={styles.infoCardTop}>
            <View style={styles.businessIconWrap}>
              <Building size={22} color="#2563eb" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.businessName}>{detailedBusiness.name}</Text>
              <Text style={styles.businessTypeText}>
                {detailedBusiness.type}
              </Text>
            </View>
            {detailedBusiness.isVerified && (
              <View style={styles.verifiedChip}>
                <CheckCircle size={13} color="#059669" />
                <Text style={styles.verifiedChipText}>Verified</Text>
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* Address row */}
          <View style={styles.addressRow}>
            <MapPin size={16} color="#6b7280" />
            <Text style={styles.addressText}>{detailedBusiness.address}</Text>
          </View>

          {/* Navigate button */}
          <Pressable
            style={({ pressed }) => [
              styles.navigateButton,
              pressed && styles.navigateButtonPressed,
            ]}
            onPress={() => setShowMap(true)}
            android_ripple={{ color: "#1d4ed8" }}
          >
            <Navigation size={16} color="#fff" />
            <Text style={styles.navigateButtonText}>View on Map</Text>
          </Pressable>
        </View>

        {/* Instructions section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Instructions</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{contributions.length}</Text>
          </View>
        </View>

        {contributions.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <ClipboardList size={36} color="#93c5fd" />
            </View>
            <Text style={styles.emptyTitle}>No instructions yet</Text>
            <Text style={styles.emptySubtitle}>
              Be the first to add delivery instructions for this location
            </Text>
          </View>
        ) : (
          contributions.map((c) => (
            <ContributionDisplay
              key={c.id || c._id}
              contrib={c}
              currentUserId={user?._id || user?.id}
              onVote={handleVote}
              onPress={handleContributionPress}
              onComment={onViewComments}
            />
          ))
        )}

        {/* Bottom padding for FAB */}
        <View style={{ height: 110 }} />
      </ScrollView>

      {/* FAB */}
      <SafeAreaView edges={["bottom"]} style={styles.fabSafe}>
        <Pressable
          style={({ pressed }) => [
            styles.fabButton,
            pressed && styles.fabButtonPressed,
          ]}
          onPress={onAddInstructions}
          android_ripple={{ color: "#1d4ed8" }}
        >
          <View style={styles.fabIconWrap}>
            <Plus size={20} color="#fff" />
          </View>
          <Text style={styles.fabText}>Add Instructions</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* STYLES                                                                      */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },
  centeredFill: {
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    padding: 32,
  },
  loadingText: {
    color: "#6b7280",
    fontSize: 14,
    marginTop: 4,
  },
  errorStateTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    textAlign: "center",
  },
  retryButton: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 24,
    backgroundColor: "#2563eb",
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },

  // ── Header ──
  headerSafe: {
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
    marginHorizontal: 8,
  },

  // ── Scroll ──
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },

  // ── Error banner ──
  errorBanner: {
    backgroundColor: "#fee2e2",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#ef4444",
  },
  errorBannerText: {
    color: "#b91c1c",
    fontSize: 13,
    fontWeight: "600",
  },

  // ── Business info card ──
  infoCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  infoCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  businessIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
  },
  businessName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  businessTypeText: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 2,
  },
  verifiedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#d1fae5",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
  },
  verifiedChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#065f46",
  },
  divider: {
    height: 1,
    backgroundColor: "#f3f4f6",
    marginBottom: 12,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 14,
  },
  addressText: {
    flex: 1,
    fontSize: 14,
    color: "#4b5563",
    lineHeight: 20,
  },
  navigateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#2563eb",
    paddingVertical: 13,
    borderRadius: 12,
    shadowColor: "#2563eb",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
    overflow: "hidden",
  },
  navigateButtonPressed: {
    backgroundColor: "#1d4ed8",
    shadowOpacity: 0.15,
  },
  navigateButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.2,
  },

  // ── Section header ──
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  countBadge: {
    backgroundColor: "#dbeafe",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1d4ed8",
  },

  // ── Empty state ──
  emptyState: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#9ca3af",
    textAlign: "center",
    lineHeight: 20,
  },

  // ── Contribution card ──
  contributionCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  contributionCardPressed: {
    backgroundColor: "#fafafa",
    borderColor: "#d1d5db",
  },
  contributionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  avatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#2563eb",
    alignItems: "center",
    justifyContent: "center",
  },
  contributionUserInfo: {
    flex: 1,
  },
  contributionUserName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 3,
  },
  levelBadge: {
    backgroundColor: "#f3f4f6",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  levelBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#4b5563",
  },
  typePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#fef3c7",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typePillText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#92400e",
  },
  dateText: {
    fontSize: 11,
    color: "#9ca3af",
  },
  contributionNotes: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 21,
    marginBottom: 10,
  },
  audioPreviewInCard: {
    backgroundColor: "#eff6ff",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "#dbeafe",
  },
  audioPreviewInCardText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1d4ed8",
    flex: 1,
  },
  audioDurationBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  audioPreviewDuration: {
    fontSize: 12,
    color: "#6b7280",
  },
  contributionFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    paddingTop: 10,
    marginTop: 2,
  },
  voteButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#f9fafb",
  },
  voteButtonLikeActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
  },
  voteButtonDislikeActive: {
    backgroundColor: "#6b7280",
    borderColor: "#6b7280",
  },
  disabledButton: {
    opacity: 0.4,
  },
  voteButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  commentButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#f9fafb",
  },
  commentButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6b7280",
  },

  // ── FAB ──
  fabSafe: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  fabButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: "#2563eb",
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: "#2563eb",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
    overflow: "hidden",
    gap: 10,
  },
  fabButtonPressed: {
    backgroundColor: "#1d4ed8",
    shadowOpacity: 0.2,
  },
  fabIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  fabText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
