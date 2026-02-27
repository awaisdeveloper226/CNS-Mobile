// app/screens/Auth/AuthScreen.types.ts

export interface User {
  _id: string;
  id?: string; // Added for compatibility (some APIs might return 'id' instead of '_id')
  name: string;
  email: string;
  level: number;

  // Gamification fields (Section 7.1, 7.2)
  contributions: number;
  totalLikesReceived: number;
  badges: string[];

  // Additional optional fields that might be returned from backend
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData extends LoginCredentials {
  name: string;
}

// Auth response from backend
export interface AuthResponse {
  token: string;
  user: User;
}

// Error response structure
export interface AuthError {
  message: string;
  errors?: Array<{
    field: string;
    message: string;
  }>;
}
