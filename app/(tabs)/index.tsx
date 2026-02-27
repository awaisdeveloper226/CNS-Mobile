// app/(tabs)/index.tsx
import React from "react";
import { View, StyleSheet, ActivityIndicator, Text } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useRouter, Href, useFocusEffect } from "expo-router";
import { AppTab } from "../shared/types";
import { Business } from "../screens/Detail/BusinessDetailScreen.types";
import AuthScreen from "../screens/Auth/AuthScreen";
import NavBar from "../components/NavBar/NavBar";
import HomeScreen from "../screens/Home/HomeScreen";
import SearchScreen from "../screens/Search/SearchScreen";
import CommunityScreen from "../screens/Community/CommunityScreen";
import ProfileScreen from "../screens/Profile/ProfileScreen";
import BusinessDetailScreen from "../screens/Detail/BusinessDetailScreen";
import UploadFlowScreen from "../screens/Upload/UploadFlowScreen";
import { useAuthContext } from "../context/AuthContext";

// Module-level variable — survives re-renders and navigation, resets on full reload only
let _pendingBusiness: Business | null = null;

export function setPendingBusiness(business: Business | null) {
  _pendingBusiness = business;
}

export default function App() {
  const { user, isLoading } = useAuthContext();
  const router = useRouter();

  const [tab, setTab] = React.useState<AppTab>("home");
  const [selectedBusiness, setSelectedBusiness] =
    React.useState<Business | null>(null);
  const [showUploadFlow, setShowUploadFlow] = React.useState(false);

  // Reset state on user change
  React.useEffect(() => {
    setTab("home");
    setSelectedBusiness(null);
    setShowUploadFlow(false);
    console.log(
      `🔷 [App.tsx] State reset triggered. User: ${user ? user.name : "null"}`,
    );
  }, [user]);

  // Fires every time this tab comes into focus — including returning from instruction screen
  useFocusEffect(
    React.useCallback(() => {
      if (_pendingBusiness) {
        setSelectedBusiness(_pendingBusiness);
        _pendingBusiness = null;
      }
    }, []),
  );

  const handleNavigate = (business: Business) => setSelectedBusiness(business);
  const handleSearchPress = () => setTab("search");
  const handleProfilePress = () => setTab("profile");
  const handleBusinessSelect = (business: Business) =>
    setSelectedBusiness(business);

  const handleTabChange = (newTab: AppTab | "add") => {
    if (newTab === "add") setShowUploadFlow(true);
    else {
      setTab(newTab);
      setSelectedBusiness(null);
      setShowUploadFlow(false);
    }
  };

  const handleUploadComplete = () => {
    setShowUploadFlow(false);
    setTab("home");
  };

  const handleAddInstructionsFromDetail = () => setShowUploadFlow(true);

  const handleViewInstruction = (instructionId: string, businessId: string) => {
    // Save to module-level variable before navigating away
    setPendingBusiness(selectedBusiness);
    router.push({
      pathname: "/instruction/[instructionId]",
      params: { instructionId, businessId },
    });
  };

  const handleViewComments = (instructionId: string) => {
    setPendingBusiness(selectedBusiness);
    router.push(`/comments/${instructionId}` as Href);
  };

  if (isLoading) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={{ marginTop: 10, color: "#6b7280" }}>Loading...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!user) {
    return (
      <SafeAreaProvider>
        <AuthScreen />
      </SafeAreaProvider>
    );
  }

  let screenContent;

  if (showUploadFlow) {
    screenContent = (
      <UploadFlowScreen
        onBack={() => setShowUploadFlow(false)}
        onComplete={handleUploadComplete}
        initialBusiness={selectedBusiness}
      />
    );
  } else if (selectedBusiness) {
    screenContent = (
      <BusinessDetailScreen
        business={selectedBusiness}
        onBack={() => setSelectedBusiness(null)}
        onAddInstructions={handleAddInstructionsFromDetail}
        onViewInstruction={handleViewInstruction}
        onViewComments={handleViewComments}
      />
    );
  } else {
    switch (tab) {
      case "home":
        screenContent = (
          <HomeScreen
            onNavigate={handleNavigate}
            onSearchPress={handleSearchPress}
            onProfilePress={handleProfilePress}
            onContributePress={() => handleTabChange("add")}
          />
        );
        break;
      case "search":
        screenContent = (
          <SearchScreen onBusinessSelect={handleBusinessSelect} />
        );
        break;
      case "community":
        screenContent = <CommunityScreen />;
        break;
      case "profile":
        screenContent = <ProfileScreen />;
        break;
      default:
        screenContent = (
          <HomeScreen
            onNavigate={handleNavigate}
            onSearchPress={handleSearchPress}
            onProfilePress={handleProfilePress}
            onContributePress={() => handleTabChange("add")}
          />
        );
        break;
    }
  }

  return (
    <SafeAreaProvider>
      <View key={user?._id || "logged-out"} style={{ flex: 1 }}>
        <SafeAreaView style={styles.container} edges={["top"]}>
          {screenContent}
        </SafeAreaView>
        {!showUploadFlow && !selectedBusiness && (
          <NavBar active={tab} onChange={handleTabChange} />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f9fafb",
  },
});
