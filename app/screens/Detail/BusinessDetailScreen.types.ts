// screens/Detail/BusinessDetailScreen.types.ts

/* ---------------- PRIMARY DATA TYPES ---------------- */

export type DeliveryType = "Courier/Parcel Delivery" | "Food Delivery" | "Both";

export type InstructionCategory =
  | "Parking / Entry Points"
  | "Navigation to Store Inside Mall"
  | "Delivery Procedure"
  | "Food Delivery Instructions"
  | "Courier/Parcel Delivery Instructions";

/* ---------------- VOTING ---------------- */

export interface UserVote {
  userId: string;
  voteType: "like" | "dislike";
}
/* ---------------- CONTRIBUTION ---------------- */

export interface Contribution {
  /** Mongo / normalized ID */
  id?: string;
  _id?: string;

  userId: string;
  userName: string;
  userLevel: number;

  photos: string[];
  /** FIX: Added the optional videos array to match backend model and usage */
  videos?: string[];

  // --- ADD THIS LINE ---
  audioUrl?: string;
  // ---------------------

  notes: string;

  type: DeliveryType;
  category: InstructionCategory;

  likes: number;
  dislikes: number;

  timestamp: Date | string;
  tags: string[];

  votedUsers?: UserVote[];
}

/* ---------------- BUSINESS ---------------- */

export interface Business {
  /** Mongo / normalized ID */
  id?: string;
  _id?: string;

  name: string;
  address: string;
  type: "Mall" | "Standalone";

  totalContributions: number;
  isVerified?: boolean;

  coordinates: {
    lat: number;
    lng: number;
  };

  contributions?: Contribution[];
}

// Add to BusinessDetailScreen.types.ts (or a shared types file)
export interface Comment {
  id: string;
  instructionId: string;
  userId?: string;
  userName: string;
  userLevel: number;
  text: string;
  timestamp: string | Date;
}
