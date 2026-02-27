import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Zap } from "lucide-react-native";
// REMOVED: import { LEADERBOARD_DATA } from './CommunityScreen.data';
import { API_ENDPOINTS } from "../../constants/network"; // Import API endpoints

// Define the expected structure of the Leaderboard data from the API
interface LeaderboardItem {
  id: string; // Unique ID (e.g., user._id)
  name: string;
  contributions: number; // total contribution count
  level: number;
  rank: number; // Derived or provided by the backend
}

export default function CommunityScreen() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLeaderboard = async () => {
    setLoading(true);
    setError(null);

    // API Implementation based on 'production' requirement (Section 7.3)
    try {
      // NOTE: Assuming the backend provides an endpoint for the leaderboard
      const response = await fetch(API_ENDPOINTS.COMMUNITY_LEADERBOARD, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          // Leaderboards are often public, but if protected: 'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        // Handle server-side errors
        throw new Error(data.message || "Failed to fetch leaderboard data.");
      }

      // Assume data is an array of users, we need to ensure it has a 'rank' property
      const rankedData: LeaderboardItem[] = data.map(
        (item: any, index: number) => ({
          id: item._id.toString(), // Ensure id is string
          name: item.name,
          contributions: item.contributions,
          level: item.level,
          rank: index + 1, // Calculate rank if not provided by backend
        }),
      );

      setLeaderboard(rankedData);
    } catch (err: any) {
      console.error("Leaderboard Fetch Error:", err);
      setError(`Could not load leaderboard: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const renderLeaderboardItem = ({ item }: { item: LeaderboardItem }) => (
    <View style={styles.leaderboardItem}>
      <Text style={styles.leaderboardRank}>{item.rank}</Text>
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={styles.cardTitle}>{item.name}</Text>
        <Text style={styles.cardText}>
          Level {item.level} - {item.contributions} contributions
        </Text>
      </View>
      {/* Visual cue for top contributors (Section 7.2) */}
      {item.rank <= 3 && <Zap size={18} color="#f59e0b" />}
    </View>
  );

  return (
    <View style={styles.screen}>
      <Text style={styles.screenTitle}>Community Leaderboard</Text>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Fetching ranks...</Text>
        </View>
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : (
        <>
          <View style={styles.leaderboardHeader}>
            <Text style={styles.leaderboardTitle}>🏆 Top Contributors</Text>
          </View>

          <FlatList
            data={leaderboard}
            renderItem={renderLeaderboardItem}
            keyExtractor={(item) => item.id.toString()}
            style={{ flexGrow: 0 }}
            ListEmptyComponent={
              <Text style={styles.emptyListText}>No contributors found.</Text>
            }
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // --- Community Screen Styles ---
  screen: {
    flex: 1,
    paddingHorizontal: 20,
    backgroundColor: "#f9fafb",
    paddingTop: 50,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 20,
    textAlign: "center",
  },
  leaderboardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  leaderboardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f2937",
  },
  badge: {
    color: "#2563eb",
    fontSize: 13,
    fontWeight: "500",
    backgroundColor: "#eff6ff",
    alignSelf: "flex-start",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  leaderboardItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: "#f59e0b",
  },
  leaderboardRank: {
    fontSize: 20,
    fontWeight: "900",
    color: "#f59e0b",
    width: 30,
    textAlign: "center",
  },
  cardTitle: {
    fontWeight: "700",
    fontSize: 18,
    color: "#1f2937",
  },
  cardText: {
    color: "#6b7280",
    fontSize: 14,
    marginLeft: 0,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 12,
  },
  addOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  addOptionText: {
    marginLeft: 10,
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  loadingText: {
    marginTop: 10,
    color: "#6b7280",
  },
  errorText: {
    color: "#ef4444",
    textAlign: "center",
    marginBottom: 15,
    fontWeight: "600",
  },
  emptyListText: {
    textAlign: "center",
    color: "#6b7280",
    padding: 20,
  },
});
