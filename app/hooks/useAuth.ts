// app/hooks/useAuth.ts
import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_ENDPOINTS, AUTH_TOKEN_KEY } from "../constants/network";
import {
  User,
  LoginCredentials,
  RegisterData,
} from "../screens/Auth/AuthScreen.types";

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
}

const useAuth = () => {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    token: null,
    isLoading: true,
    error: null,
  }); // Helper function to fetch user data with a token

  const fetchUserWithToken = async (token: string): Promise<User | null> => {
    console.log(
      "🔵 [fetchUserWithToken] Starting with token:",
      token.substring(0, 20) + "...",
    );
    console.log("🔵 [fetchUserWithToken] Calling:", API_ENDPOINTS.AUTH_ME);
    try {
      const res = await fetch(API_ENDPOINTS.AUTH_ME, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log("🔵 [fetchUserWithToken] Response status:", res.status);
      console.log("🔵 [fetchUserWithToken] Response ok:", res.ok);
      const responseText = await res.text();
      console.log("🔵 [fetchUserWithToken] Raw response:", responseText);
      if (res.ok) {
        const userData = JSON.parse(responseText);
        console.log("✅ [fetchUserWithToken] User data:", userData);
        return userData;
      } else {
        console.error(
          "❌ [fetchUserWithToken] Failed with status:",
          res.status,
        );
        console.error("❌ [fetchUserWithToken] Error body:", responseText);
        // Do NOT set authState here. Let the caller (login/register/init) handle the final state.
        return null;
      }
    } catch (err) {
      console.error("❌ [fetchUserWithToken] Exception:", err);
      // Do NOT set authState here. Let the caller (login/register/init) handle the final state.
      return null;
    }
  }; // Load token & user on app start

  useEffect(() => {
    const loadToken = async () => {
      console.log("🟡 [INIT] Loading stored token...");
      try {
        const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
        console.log(
          "🟡 [INIT] Token from storage:",
          token ? token.substring(0, 20) + "..." : "null",
        );
        if (token) {
          const userData = await fetchUserWithToken(token);
          if (userData) {
            console.log("✅ [INIT] Auto-login successful");
            setAuthState({
              user: userData,
              token,
              isLoading: false,
              error: null,
            });
          } else {
            console.log("⚠️ [INIT] Token invalid, clearing...");
            await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
            // 💥 FIXED: Ensure isLoading is false and user is null on invalid token
            setAuthState({
              user: null,
              token: null,
              isLoading: false,
              error: null,
            });
          }
        } else {
          console.log("🟡 [INIT] No token found, user needs to login");
          // 💥 FIXED: Ensure isLoading is false when no token is found
          setAuthState((prev) => ({ ...prev, isLoading: false }));
        }
      } catch (err) {
        console.error("❌ [INIT] Error:", err);
        // 💥 FIXED: Ensure isLoading is false on initialization error
        setAuthState((prev) => ({ ...prev, isLoading: false }));
      }
    };
    loadToken();
  }, []); // LOGIN

  const login = async (credentials: LoginCredentials): Promise<boolean> => {
    console.log("🟢 [LOGIN] Starting login for:", credentials.email);
    console.log("🟢 [LOGIN] Endpoint:", API_ENDPOINTS.AUTH_LOGIN);
    setAuthState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      // 1. Get token from /auth/login
      const res = await fetch(API_ENDPOINTS.AUTH_LOGIN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      console.log("🟢 [LOGIN] Response status:", res.status);
      const responseText = await res.text();
      console.log("🟢 [LOGIN] Raw response:", responseText);
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (e) {
        data = { message: "Server error, no valid response." };
      }
      if (!res.ok) {
        console.error("❌ [LOGIN] Failed:", data.message || data);
        // 💥 FIXED: Ensure isLoading is false on API failure
        setAuthState((prev) => ({
          ...prev,
          isLoading: false,
          error: data.message || "Login failed",
        }));
        return false;
      }

      console.log(
        "🟢 [LOGIN] Token received:",
        data.token ? data.token.substring(0, 20) + "..." : "null",
      ); // 2. Store token

      await AsyncStorage.setItem(AUTH_TOKEN_KEY, data.token);
      console.log("🟢 [LOGIN] Token stored in AsyncStorage"); // 3. Fetch user data using token

      const userData = await fetchUserWithToken(data.token);
      if (!userData) {
        console.error("❌ [LOGIN] Failed to fetch user data");
        // 💥 FIXED: Ensure isLoading is false on failure to fetch user
        setAuthState((prev) => ({
          ...prev,
          isLoading: false,
          error: "Failed to fetch user data",
        }));
        return false;
      } // 4. Update state with user object

      console.log("✅ [LOGIN] Setting user state:", userData.name);
      setAuthState({
        user: userData,
        token: data.token,
        isLoading: false,
        error: null,
      });
      console.log("✅ [LOGIN] State updated, login complete");
      return true;
    } catch (err: any) {
      console.error("❌ [LOGIN] Exception:", err.message);
      // 💥 FIXED: Ensure isLoading is false on exception
      setAuthState((prev) => ({
        ...prev,
        isLoading: false,
        error: err.message,
      }));
      return false;
    }
  }; // REGISTER

  const register = async (data: RegisterData): Promise<boolean> => {
    console.log("🟣 [REGISTER] Starting registration for:", data.email);
    console.log("🟣 [REGISTER] Endpoint:", API_ENDPOINTS.AUTH_REGISTER);
    setAuthState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      // 1. Register and get token
      const res = await fetch(API_ENDPOINTS.AUTH_REGISTER, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      console.log("🟣 [REGISTER] Response status:", res.status);
      const responseText = await res.text();
      console.log("🟣 [REGISTER] Raw response:", responseText);
      let result;
      try {
        result = JSON.parse(responseText);
      } catch (e) {
        result = { message: "Server error, no valid response." };
      }
      if (!res.ok) {
        console.error("❌ [REGISTER] Failed:", result.message || result);
        // 💥 FIXED: Ensure isLoading is false on API failure
        setAuthState((prev) => ({
          ...prev,
          isLoading: false,
          error: result.message || "Registration failed",
        }));
        return false;
      }

      console.log(
        "🟣 [REGISTER] Token received:",
        result.token ? result.token.substring(0, 20) + "..." : "null",
      ); // 2. Store token

      await AsyncStorage.setItem(AUTH_TOKEN_KEY, result.token);
      console.log("🟣 [REGISTER] Token stored in AsyncStorage"); // 3. Fetch user data using token

      const userData = await fetchUserWithToken(result.token);
      if (!userData) {
        console.error("❌ [REGISTER] Failed to fetch user data");
        // 💥 FIXED: Ensure isLoading is false on failure to fetch user
        setAuthState((prev) => ({
          ...prev,
          isLoading: false,
          error: "Failed to fetch user data",
        }));
        return false;
      } // 4. Update state with user object

      console.log("✅ [REGISTER] Setting user state:", userData.name);
      setAuthState({
        user: userData,
        token: result.token,
        isLoading: false,
        error: null,
      });
      console.log("✅ [REGISTER] State updated, registration complete");
      return true;
    } catch (err: any) {
      console.error("❌ [REGISTER] Exception:", err.message);
      // 💥 FIXED: Ensure isLoading is false on exception
      setAuthState((prev) => ({
        ...prev,
        isLoading: false,
        error: err.message,
      }));
      return false;
    }
  }; // LOGOUT

  const logout = async () => {
    console.log("🔴 [LOGOUT] Logging out...");
    await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
    // 💥 FIXED: Ensure isLoading is false immediately on logout
    setAuthState({ user: null, token: null, isLoading: false, error: null });
    console.log("🔴 [LOGOUT] Complete");
  }; // Debug: Log whenever authState.user changes

  useEffect(() => {
    console.log(
      "🔷 [useAuth] authState.user changed to:",
      authState.user ? authState.user.name : "null",
    );
  }, [authState.user]);

  return {
    user: authState.user,
    token: authState.token,
    isLoading: authState.isLoading,
    error: authState.error,
    login,
    register,
    logout,
  };
};

export default useAuth;
