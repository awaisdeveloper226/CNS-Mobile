// app/screens/Profile/ProfileScreen.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { User, LogOut } from "lucide-react-native";
// REMOVED: import { useRouter } from "expo-router";
import { useAuthContext } from "../../context/AuthContext";
import { API_ENDPOINTS } from "../../constants/network";
import { User as UserType } from "../Auth/AuthScreen.types";
// REMOVED: const router = useRouter(); // Removed initialization

export default function ProfileScreen() {
  const { user, token, logout } = useAuthContext();
  const [profile, setProfile] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async () => {
    console.log("🟣 [ProfileScreen] Fetching profile...");

    if (!token || !user) {
      console.log(
        "⚠️ [ProfileScreen] No token or user, App will show AuthScreen",
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(API_ENDPOINTS.AUTH_ME, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        console.error(
          "❌ [ProfileScreen] Profile fetch failed:",
          response.status,
        ); // If token fails, force logout
        if (response.status === 401) {
          console.log("🔴 [ProfileScreen] 401 error, logging out...");
          await logout(); // REMOVED: router.replace('/auth');
          return;
        }
        throw new Error(data.message || "Failed to fetch profile.");
      }

      console.log("✅ [ProfileScreen] Profile fetched:", data.name);
      setProfile(data);
    } catch (err: any) {
      console.error("❌ [ProfileScreen] Fetch error:", err);
      setError(err.message || "Could not load profile data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [token]);

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            await logout(); // REMOVED: router.replace('/auth'); // Relying on App.tsx conditional rendering
          },
        },
      ],
      { cancelable: true },
    );
  }; // If not authenticated, return null and let App.tsx handle navigation

  if (!user) {
    return null;
  }

  if (loading) {
    return (
      <View style={[styles.screen, styles.loadingContainer]}>
                <ActivityIndicator size="large" color="#2563eb" />       {" "}
        <Text style={styles.loadingText}>Loading profile...</Text>     {" "}
      </View>
    );
  } // Use profile data from fetch, or fallback to user from hook

  const displayProfile = profile || user; // PRODUCTION FIX: Use actual gamification fields

  const contributionsCount = displayProfile.contributions || 0;
  const likesReceived = displayProfile.totalLikesReceived || 0; // Simple logic for Title display (Section 7.2)

  const getLevelTitle = (level: number) => {
    if (level >= 10) return "Master Mapper";
    if (level >= 5) return "Local Guide";
    if (level >= 3) return "Expert Navigator";
    return "Rookie Courier";
  };

  const levelTitle = getLevelTitle(displayProfile.level);

  return (
    <ScrollView style={styles.screen}>
            <Text style={styles.screenTitle}>My Profile</Text>     {" "}
      {error && (
        <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{error}</Text>       {" "}
        </View>
      )}
           {" "}
      <View style={styles.profileSummary}>
               {" "}
        <View style={styles.avatarCircle}>
                    <User size={60} color="#2563eb" />       {" "}
        </View>
                <Text style={styles.profileName}>{displayProfile.name}</Text>   
            {/* Display Level and Title (Section 7.2) */}       {" "}
        <Text style={styles.profileLevel}>
                    Level {displayProfile.level}: {levelTitle}       {" "}
        </Text>
               {" "}
        <Text style={styles.profileEmail}>{displayProfile.email || ""}</Text>   
         {" "}
      </View>
            {/* CONTRIBUTION STATISTICS (Section 7.1) */}     {" "}
      <Text style={[styles.sectionTitle, { marginTop: 20 }]}>
                Contribution Statistics      {" "}
      </Text>
           {" "}
      <View style={styles.statsContainer}>
               {" "}
        <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{contributionsCount}</Text> 
                  <Text style={styles.statLabel}>Contributions</Text>     
           {" "}
        </View>
               {" "}
        <View style={styles.statBox}>
                   {" "}
          <Text style={styles.statNumber}>{displayProfile.level}</Text>         {" "}
          <Text style={styles.statLabel}>Current Level</Text>       {" "}
        </View>
               {" "}
        {/* PRODUCTION FIX: Display totalLikesReceived (Metric for Levels - Section 7.1) */}
               {" "}
        <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{likesReceived}</Text>     
              <Text style={styles.statLabel}>Likes Received</Text>       {" "}
        </View>
             {" "}
      </View>
            {/* BADGES DISPLAY (Optional UI for Section 7.2) */}     {" "}
      {displayProfile.badges && displayProfile.badges.length > 0 && (
        <>
                    <Text style={styles.sectionTitle}>Earned Badges</Text>     
             {" "}
          <View style={styles.badgesContainer}>
                       {" "}
            {displayProfile.badges.map((badge, index) => (
              <View key={index} style={styles.badgePill}>
                                <Text style={styles.badgeText}>{badge}</Text>   
                         {" "}
              </View>
            ))}
                     {" "}
          </View>
                 {" "}
        </>
      )}
           {" "}
      <Pressable style={styles.logoutButton} onPress={handleLogout}>
                <LogOut size={20} color="#fff" />       {" "}
        <Text style={styles.logoutButtonText}>Logout</Text>     {" "}
      </Pressable>
            <View style={{ height: 50 }} />   {" "}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,

    paddingHorizontal: 20,

    backgroundColor: "#f9fafb",

    paddingTop: 50,
  },

  loadingContainer: {
    justifyContent: "center",

    alignItems: "center",
  },

  loadingText: {
    marginTop: 10,

    color: "#6b7280",

    fontSize: 16,
  },

  errorBanner: {
    backgroundColor: "#fee2e2",

    padding: 12,

    borderRadius: 8,

    marginBottom: 16,

    borderLeftWidth: 4,

    borderLeftColor: "#dc2626",
  },

  errorText: {
    color: "#dc2626",

    textAlign: "center",

    fontWeight: "600",

    fontSize: 14,
  },

  screenTitle: {
    fontSize: 28,

    fontWeight: "700",

    color: "#1f2937",

    marginBottom: 20,

    textAlign: "center",
  },

  profileSummary: {
    backgroundColor: "#fff",

    padding: 30,

    borderRadius: 16,

    alignItems: "center",

    marginBottom: 20,

    borderWidth: 1,

    borderColor: "#e5e7eb",

    elevation: 2,

    shadowColor: "#000",

    shadowOffset: { width: 0, height: 2 },

    shadowOpacity: 0.1,

    shadowRadius: 4,
  },

  avatarCircle: {
    width: 100,

    height: 100,

    borderRadius: 50,

    backgroundColor: "#dbeafe",

    alignItems: "center",

    justifyContent: "center",

    marginBottom: 16,
  },

  profileName: {
    fontSize: 24,

    fontWeight: "700",

    color: "#1f2937",

    marginBottom: 4,
  },

  profileLevel: {
    fontSize: 16,

    color: "#2563eb",

    fontWeight: "600",

    marginTop: 4,
  },

  profileEmail: {
    fontSize: 14,

    color: "#6b7280",

    marginTop: 8,
  },

  sectionTitle: {
    fontSize: 18,

    fontWeight: "600",

    color: "#1f2937",

    marginBottom: 12,
  },

  statsContainer: {
    flexDirection: "row",

    justifyContent: "space-between",

    marginBottom: 20,

    backgroundColor: "#fff",

    borderRadius: 12,

    padding: 16,

    borderWidth: 1,

    borderColor: "#e5e7eb",

    elevation: 2,

    shadowColor: "#000",

    shadowOffset: { width: 0, height: 1 },

    shadowOpacity: 0.1,

    shadowRadius: 2,
  },

  statBox: {
    alignItems: "center",

    flex: 1,

    padding: 10,
  },

  statNumber: {
    fontSize: 24, // Reduced font size slightly for 3 columns

    fontWeight: "800",

    color: "#2563eb",

    marginTop: 4, // Added margin for icon
  },

  statLabel: {
    fontSize: 12,

    color: "#6b7280",

    marginTop: 4,

    textAlign: "center",
  },

  // NEW Styles for badges

  badgesContainer: {
    flexDirection: "row",

    flexWrap: "wrap",

    gap: 8,

    marginBottom: 20,
  },

  badgePill: {
    backgroundColor: "#f59e0b",

    paddingVertical: 6,

    paddingHorizontal: 12,

    borderRadius: 20,

    borderWidth: 1,

    borderColor: "#d97706",
  },

  badgeText: {
    color: "#fff",

    fontSize: 14,

    fontWeight: "600",
  },

  // End NEW Styles

  addOption: {
    flexDirection: "row",

    alignItems: "center",

    backgroundColor: "#fff",

    padding: 16,

    borderRadius: 12,

    marginBottom: 12,

    borderWidth: 1,

    borderColor: "#e5e7eb",

    elevation: 1,

    shadowColor: "#000",

    shadowOffset: { width: 0, height: 1 },

    shadowOpacity: 0.05,

    shadowRadius: 2,
  },

  addOptionText: {
    marginLeft: 12,

    fontSize: 16,

    fontWeight: "600",

    color: "#1f2937",
  },

  logoutButton: {
    flexDirection: "row",

    backgroundColor: "#dc2626",

    paddingVertical: 16,

    borderRadius: 12,

    alignItems: "center",

    justifyContent: "center",

    marginTop: 30,

    marginBottom: 50,

    gap: 8,

    elevation: 2,

    shadowColor: "#000",

    shadowOffset: { width: 0, height: 2 },

    shadowOpacity: 0.1,

    shadowRadius: 4,
  },

  logoutButtonText: {
    color: "#fff",

    fontSize: 16,

    fontWeight: "600",
  },
});
