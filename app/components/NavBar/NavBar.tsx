import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Home, Search, Plus, Users, User } from "lucide-react-native";
import { AppTab } from "../../shared/types";

interface NavBarProps {
  active: AppTab;
  onChange: (newTab: AppTab | "add") => void;
}

export default function NavBar({ active, onChange }: NavBarProps) {
  return (
    <SafeAreaView edges={["bottom"]} style={styles.safeArea}>
      <View style={styles.nav}>
        <Pressable onPress={() => onChange("home")} style={styles.navItem}>
          <Home color={active === "home" ? "#2563eb" : "#999"} />
          <Text
            style={active === "home" ? styles.navTextActive : styles.navText}
          >
            Home
          </Text>
        </Pressable>
        <Pressable onPress={() => onChange("search")} style={styles.navItem}>
          <Search color={active === "search" ? "#2563eb" : "#999"} />
          <Text
            style={active === "search" ? styles.navTextActive : styles.navText}
          >
            Search
          </Text>
        </Pressable>
        <Pressable onPress={() => onChange("add")} style={styles.addNavButton}>
          <Plus color="#fff" size={28} />
        </Pressable>
        <Pressable onPress={() => onChange("community")} style={styles.navItem}>
          <Users color={active === "community" ? "#2563eb" : "#999"} />
          <Text
            style={
              active === "community" ? styles.navTextActive : styles.navText
            }
          >
            Community
          </Text>
        </Pressable>
        <Pressable onPress={() => onChange("profile")} style={styles.navItem}>
          <User color={active === "profile" ? "#2563eb" : "#999"} />
          <Text
            style={active === "profile" ? styles.navTextActive : styles.navText}
          >
            Profile
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: "#fff",
  },
  nav: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
  },
  navItem: {
    alignItems: "center",
  },
  navText: {
    fontSize: 10,
    color: "#999",
    textAlign: "center",
  },
  navTextActive: {
    fontSize: 10,
    color: "#2563eb",
    textAlign: "center",
    fontWeight: "600",
  },
  addNavButton: {
    backgroundColor: "#2563eb",
    width: 55,
    height: 55,
    borderRadius: 27.5,
    justifyContent: "center",
    alignItems: "center",
    marginTop: -20,
    shadowColor: "#2563eb",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
});
