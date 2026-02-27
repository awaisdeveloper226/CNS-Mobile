export const API_BASE_URL = `https://cns-backend-production.up.railway.app/api`;

export const API_ENDPOINTS = {
  // Auth
  AUTH_REGISTER: `${API_BASE_URL}/auth/register`,
  AUTH_LOGIN: `${API_BASE_URL}/auth/login`,
  AUTH_ME: `${API_BASE_URL}/auth/me`, // Businesses & Details

  BUSINESSES: `${API_BASE_URL}/businesses`, // GET: All popular businesses, POST: Create new business
  BUSINESS_DETAIL: (id: string) => `${API_BASE_URL}/businesses/${id}`, // GET: Single business detail
  // Community (Assuming this endpoint is implemented on the backend as discussed)
  COMMUNITY_LEADERBOARD: `${API_BASE_URL}/community/leaderboard`, // GET: Top contributors

  // Add these to API_ENDPOINTS:
  INSTRUCTION_COMMENTS: (id: string) =>
    `${API_BASE_URL}/instructions/${id}/comments`, // GET: Comments for an instruction, POST: Add comment to instruction
  // Instructions

  CONTRIBUTIONS: `${API_BASE_URL}/instructions`, // POST: Create instruction
  // FIX: Added a dedicated DETAIL endpoint for fetching a single instruction, used in InstructionDetailScreen.tsx
  CONTRIBUTION_DETAIL: (id: string) => `${API_BASE_URL}/instructions/${id}`, // GET: Single instruction detail
  CONTRIBUTION_LIKE: (id: string) => `${API_BASE_URL}/instructions/${id}/like`, // PUT: Like instruction (Section 5.3)
  CONTRIBUTION_DISLIKE: (id: string) =>
    `${API_BASE_URL}/instructions/${id}/dislike`, // PUT: Dislike instruction (Section 5.3)
};

// Key used to store the authentication token in local storage (e.g., AsyncStorage)
export const AUTH_TOKEN_KEY = "courierNavigatorToken";
