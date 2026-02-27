import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Appearance, View, Platform } from "react-native";
import { useEffect, useState } from "react";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

function LayoutContent() {
  const [scheme, setScheme] = useState(Appearance.getColorScheme());
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  const isDark = scheme === "dark";
  const bg = isDark ? "#000000" : "#ffffff";

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: bg,
        paddingTop: Platform.OS === "android" ? insets.top : 0,
      }}
    >
      {/* ✅ Correct modern way */}
      <StatusBar
        style={isDark ? "light" : "dark"}
        translucent
        backgroundColor="transparent"
      />

      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: bg },
        }}
      />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <LayoutContent />
    </SafeAreaProvider>
  );
}
