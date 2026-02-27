// app/screens/Auth/AuthScreen.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MapPin, Mail, Lock, User as UserIcon } from "lucide-react-native";
import { useAuthContext } from "../../context/AuthContext";

export default function AuthScreen() {
  const { login, register, isLoading, error, user } = useAuthContext();

  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Reset form fields when user logs out
  useEffect(() => {
    if (!user) {
      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setIsSignUp(false);
    }
  }, [user]);

  const handleSubmit = async () => {
    let success = false;

    if (isSignUp) {
      if (!name || !email || !password) {
        Alert.alert("Error", "All fields are required");
        return;
      }
      if (password !== confirmPassword) {
        Alert.alert("Error", "Passwords do not match");
        return;
      }

      success = await register({ name, email, password });

      if (!success) {
        Alert.alert("Registration Failed", error || "Try again");
      }
    } else {
      if (!email || !password) {
        Alert.alert("Error", "Email and password are required");
        return;
      }

      success = await login({ email, password });

      if (!success) {
        Alert.alert("Login Failed", error || "Invalid credentials");
      }
    }
  };

  return (
    <SafeAreaView style={styles.authContainer}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.innerContainer}>
            <View style={styles.authHeader}>
              <MapPin size={60} color="#2563eb" />
              <Text style={styles.authTitle}>CNS</Text>
              <Text style={styles.authSubtitle}>
                Community powered delivery guides
              </Text>
            </View>

            <View style={styles.authForm}>
              <Text style={styles.authFormTitle}>
                {isSignUp ? "Create Account" : "Welcome Back"}
              </Text>

              {error && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {isSignUp && (
                <View style={styles.inputGroup}>
                  <UserIcon size={20} color="#6b7280" />
                  <TextInput
                    style={styles.authInput}
                    placeholderTextColor="#9ca3af"
                    placeholder="Name"
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              )}

              <View style={styles.inputGroup}>
                <Mail size={20} color="#6b7280" />
                <TextInput
                  style={styles.authInput}
                  placeholderTextColor="#9ca3af"
                  placeholder="Email"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <View style={styles.inputGroup}>
                <Lock size={20} color="#6b7280" />
                <TextInput
                  style={styles.authInput}
                  placeholder="Password"
                  value={password}
                  placeholderTextColor="#9ca3af"
                  onChangeText={setPassword}
                  secureTextEntry
                />
              </View>

              {isSignUp && (
                <View style={styles.inputGroup}>
                  <Lock size={20} color="#6b7280" />
                  <TextInput
                    style={styles.authInput}
                    placeholder="Confirm Password"
                    value={confirmPassword}
                    placeholderTextColor="#9ca3af"
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                  />
                </View>
              )}

              <Pressable
                style={[
                  styles.primaryButton,
                  isLoading && styles.primaryButtonDisabled,
                ]}
                onPress={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {isSignUp ? "Sign Up" : "Sign In"}
                  </Text>
                )}
              </Pressable>

              <Pressable onPress={() => setIsSignUp(!isSignUp)}>
                <Text style={styles.toggleText}>
                  {isSignUp
                    ? "Already have an account? Sign In"
                    : "Don't have an account? Sign Up"}
                </Text>
              </Pressable>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authContainer: { flex: 1, backgroundColor: "#f9fafb" },
  innerContainer: { flex: 1, justifyContent: "center", paddingHorizontal: 20 },

  authHeader: { alignItems: "center", marginBottom: 40, paddingTop: 30 },
  authTitle: { fontSize: 32, fontWeight: "800", marginTop: 20 },
  authSubtitle: { color: "#6b7280", marginTop: 8 },

  authForm: {
    backgroundColor: "#fff",
    padding: 24,
    borderRadius: 16,
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },

  authFormTitle: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 24,
    textAlign: "center",
  },

  errorContainer: {
    backgroundColor: "#fee2e2",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#dc2626",
  },
  errorText: { color: "#dc2626", fontWeight: "600", fontSize: 14 },

  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
    backgroundColor: "#f9fafb",
  },
  authInput: { flex: 1, marginLeft: 10, fontSize: 16, color: "#1f2937" },

  primaryButton: {
    backgroundColor: "#2563eb",
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 8,
  },
  primaryButtonDisabled: { backgroundColor: "#93c5fd" },
  primaryButtonText: { color: "#fff", fontWeight: "600" },

  toggleText: { textAlign: "center", color: "#2563eb", marginTop: 20 },
});
