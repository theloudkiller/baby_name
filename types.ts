
export type Gender = 'boy' | 'girl' | 'unisex';

export interface BabyName {
  id: string;
  name: string;
  gender: Gender;
  meaning?: string;
  added_by_id: string;
  added_by_name: string;
  created_at: string;
  upvotes: number;
  downvotes: number;
  user_vote?: number; // 1 for up, -1 for down, undefined for none
}

export interface UserSession {
  userName: string;
  userId: string;
  phone: string;
}

export interface AISuggestion {
  name: string;
  meaning: string;
  gender: Gender;
}
