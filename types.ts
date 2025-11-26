
export enum Sender {
  USER = 'USER',
  BOT = 'BOT',
}

export interface TranscriptEntry {
  sender: Sender;
  text: string;
  timestamp: string;
  missionId?: string;
  isFinal?: boolean;
}

export enum ConnectionStatus {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export enum MissionStatus {
    ASSIGNED = 'ASSIGNED',       // Bot offered it, waiting for user to Accept
    IN_PROGRESS = 'IN_PROGRESS', // User accepted, working on it
    PENDING_REVIEW = 'PENDING_REVIEW',
    COMPLETED = 'COMPLETED',
    REJECTED = 'REJECTED'        // User denied it
}

// Main categories for the clue matrix
export enum MissionCategory {
    KNOW = 'KNOW',
    ACTION = 'ACTION',
    SHARE = 'SHARE',
    ALTERNATIVE = 'ALTERNATIVE',
}

// Subcategories for the clue matrix
export enum MissionSubcategory {
    LOVE_HUMAN_RELATIONSHIPS = 'Love/Human Relationships',
    RACISM = 'Racism',
    SEXISM = 'Sexism',
    HOMO_TRANSphobia = 'Homo/Transphobia',
    THE_THREAT_OF_AI = 'The Threat of AI',
}

export interface Mission {
    id: string;
    description: string;
    points: number;
    status: MissionStatus;
    submissionText?: string;
    submissionImage?: string | null;
    reviewComment?: string;
    category?: MissionCategory;
    subcategory?: MissionSubcategory;
    title?: string; // Optional title for display
    issue?: string; // Optional issue label
}

export interface P2PMessage {
    id: string;
    fromId: string;
    fromName: string;
    toId: string;
    content: string;
    timestamp: number;
    read: boolean;
    relatedMissionId?: string; // If sharing a mission
}

export interface AgentProfile {
  id:string;
  name: string;
  firstName?: string;
  lastName?: string;
  peacePoints: number;
  password: string;
  missions: Mission[];
  phone?: string;
  isPhonePublic?: boolean;
  email?: string;
  avatar?: string; // Base64 encoded image
  bio?: string;    // "Why I joined the Resistance"
}