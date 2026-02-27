// screens/Home/HomeScreen.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import {
  Search,
  Settings,
  Plus,
  CheckCircle,
  MapPin,
} from "lucide-react-native";
import { Business } from "../Detail/BusinessDetailScreen.types";
import { API_ENDPOINTS } from "../../constants/network";

interface BusinessCardProps {
  business: Business;
  onNavigate: (business: Business) => void;
}

function BusinessCardComponent({ business, onNavigate }: BusinessCardProps) {
  return (
    <Pressable style={styles.card} onPress={() => onNavigate(business)}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{business.name}</Text>
        {business.isVerified && (
          // Verified Business badge (Section 6.1)
          <CheckCircle size={16} color="#10b981" />
        )}
      </View>
      <View style={styles.row}>
        <MapPin size={14} color="#555" />
        <Text style={styles.cardText}>{business.address}</Text>
      </View>
      {/* totalContributions count (Section 8.1) */}
      <Text style={styles.badge}>
        {business.totalContributions} instructions
      </Text>
    </Pressable>
  );
}

interface HomeScreenProps {
  onNavigate: (business: Business) => void;
  onSearchPress: () => void;
  onProfilePress: () => void;
  onContributePress: () => void;
}

export default function HomeScreen({
  onNavigate,
  onSearchPress,
  onProfilePress,
  onContributePress,
}: HomeScreenProps) {
  // PRODUCTION READY: Initialize with empty array, no mock data fallback
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLocations = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetching popular businesses list (API_ENDPOINTS.BUSINESSES -> GET /api/businesses)
      const response = await fetch(API_ENDPOINTS.BUSINESSES);

      if (!response.ok) {
        // Read detailed error message from backend
        const errorData = await response.json();
        throw new Error(
          errorData.message || "Failed to fetch popular businesses.",
        );
      }

      const data = await response.json();
      setBusinesses(data);
    } catch (err: any) {
      console.error("API Fetch Error:", err);
      // Display clear error to the user, DO NOT fall back to mock data
      setError(`Could not load popular locations: ${err.message}`);
      setBusinesses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>CNS</Text>
          <Text style={styles.subTitle}>Community powered delivery guides</Text>
        </View>
        {/* Profile/Settings Icon (Section 3.1) */}
        <Pressable onPress={onProfilePress} style={styles.profileIcon}>
          <Settings size={24} color="#555" />
        </Pressable>
      </View>

      {/* Search Bar (Section 3.1) */}
      <Pressable onPress={onSearchPress} style={styles.searchBox}>
        <Search size={18} color="#999" />
        <TextInput
          placeholder="Search businesses..."
          placeholderTextColor="#9ca3af"
          style={styles.input}
          editable={false}
        />
      </Pressable>

      {/* Start Contributing Button (Section 3.2) */}
      <Pressable style={styles.contributeButton} onPress={onContributePress}>
        <Plus size={24} color="#fff" />
        <Text style={styles.contributeButtonText}>Start Contributing</Text>
      </Pressable>

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading locations...</Text>
        </View>
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Popular Businesses & Malls (Section 3.2) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Popular Businesses</Text>
        {businesses.map((b) => (
          <BusinessCardComponent
            key={b.id}
            business={b}
            onNavigate={onNavigate}
          />
        ))}
        {/* Empty state handling */}
        {!loading && !error && businesses.length === 0 && (
          <Text style={styles.emptyText}>
            No popular businesses found. Try searching or creating one!
          </Text>
        )}
      </View>
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // --- Styles ---
  container: {
    padding: 16,
    backgroundColor: "#f9fafb",
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  profileIcon: {
    marginTop: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1f2937",
  },
  subTitle: {
    color: "#6b7280",
    fontSize: 14,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  input: {
    marginLeft: 10,
    flex: 1,
    fontSize: 16,
    color: "#1f2937",
  },
  contributeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    borderRadius: 10,
    marginBottom: 24,
  },
  contributeButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 10,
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
  recentLocationsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  recentLocationPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#eff6ff",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#bfdbfe",
  },
  recentLocationText: {
    marginLeft: 6,
    fontSize: 14,
    color: "#1e40af",
  },
  card: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#2563eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  cardTitle: {
    fontWeight: "700",
    fontSize: 18,
    color: "#1f2937",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  cardText: {
    marginLeft: 6,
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
  loadingContainer: {
    alignItems: "center",
    paddingVertical: 40,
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
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    padding: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    backgroundColor: "#fff",
  },
});
