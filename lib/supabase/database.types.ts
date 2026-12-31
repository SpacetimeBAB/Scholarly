export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type ResearchInterest = {
  Row: {
    id: string;
    slug: string;
    label: string;
    image_url: string | null;
    sort_order: number;
    created_at: string;
  };
  Insert: {
    id?: string;
    slug: string;
    label: string;
    image_url?: string | null;
    sort_order?: number;
    created_at?: string;
  };
  Update: {
    id?: string;
    slug?: string;
    label?: string;
    image_url?: string | null;
    sort_order?: number;
    created_at?: string;
  };
  Relationships: [];
};

type Profile = {
  Row: {
    id: string;
    name: string | null;
    active_interest_id: string | null;
    custom_interest: string | null;
    has_completed_onboarding: boolean;
    location_geohash: string | null;
    location_label: string | null;
    location_consent_at: string | null;
    radius_km: number | null;
    created_at: string;
    updated_at: string;
  };
  Insert: {
    id: string;
    name?: string | null;
    active_interest_id?: string | null;
    custom_interest?: string | null;
    has_completed_onboarding?: boolean;
    location_geohash?: string | null;
    location_label?: string | null;
    location_consent_at?: string | null;
    radius_km?: number | null;
    created_at?: string;
    updated_at?: string;
  };
  Update: {
    id?: string;
    name?: string | null;
    active_interest_id?: string | null;
    custom_interest?: string | null;
    has_completed_onboarding?: boolean;
    location_geohash?: string | null;
    location_label?: string | null;
    location_consent_at?: string | null;
    radius_km?: number | null;
    created_at?: string;
    updated_at?: string;
  };
  Relationships: [];
};

type UserInterest = {
  Row: {
    id: string;
    user_id: string;
    interest_id: string | null;
    custom_label: string | null;
    created_at: string;
  };
  Insert: {
    id?: string;
    user_id: string;
    interest_id?: string | null;
    custom_label?: string | null;
    created_at?: string;
  };
  Update: {
    id?: string;
    user_id?: string;
    interest_id?: string | null;
    custom_label?: string | null;
    created_at?: string;
  };
  Relationships: [];
};

type SavedPaper = {
  Row: {
    id: string;
    user_id: string;
    openalex_id: string;
    title: string;
    url: string;
    authors: string | null;
    publication_year: number | null;
    venue: string | null;
    links: Record<string, string>;
    created_at: string;
  };
  Insert: {
    id?: string;
    user_id: string;
    openalex_id: string;
    title: string;
    url: string;
    authors?: string | null;
    publication_year?: number | null;
    venue?: string | null;
    links?: Record<string, string>;
    created_at?: string;
  };
  Update: {
    id?: string;
    user_id?: string;
    openalex_id?: string;
    title?: string;
    url?: string;
    authors?: string | null;
    publication_year?: number | null;
    venue?: string | null;
    links?: Record<string, string>;
    created_at?: string;
  };
  Relationships: [];
};

type SavedResearcher = {
  Row: {
    user_id: string;
    researcher_id: string;
    name: string;
    institution_name: string;
    saved_at: string;
  };
  Insert: {
    user_id: string;
    researcher_id: string;
    name: string;
    institution_name: string;
    saved_at?: string;
  };
  Update: {
    user_id?: string;
    researcher_id?: string;
    name?: string;
    institution_name?: string;
    saved_at?: string;
  };
  Relationships: [];
};

type RecentSearch = {
  Row: { id: number; user_id: string; query: string; kind: 'paper' | 'topic' | 'researcher'; created_at: string };
  Insert: { id?: number; user_id: string; query: string; kind: 'paper' | 'topic' | 'researcher'; created_at?: string };
  Update: { id?: number; user_id?: string; query?: string; kind?: 'paper' | 'topic' | 'researcher'; created_at?: string };
  Relationships: [];
};

type StudentProfile = {
  Row: { user_id: string; share_token: string; content: Json; updated_at: string };
  Insert: { user_id: string; share_token: string; content: Json; updated_at?: string };
  Update: { user_id?: string; share_token?: string; content?: Json; updated_at?: string };
  Relationships: [];
};

type ProfileHandle = {
  Row: { handle: string; display: string; user_id: string | null; is_current: boolean; claimed_at: string };
  Insert: never; // written only by claim_profile_handle
  Update: never;
  Relationships: [];
};

type StudentSave = {
  Row: { user_id: string; kind: 'research' | 'paper'; content: Json; updated_at: string };
  Insert: { user_id: string; kind: 'research' | 'paper'; content: Json; updated_at?: string };
  Update: { user_id?: string; kind?: 'research' | 'paper'; content?: Json; updated_at?: string };
  Relationships: [];
};

type ProgressEventRow = {
  Row: { user_id: string; event: string; item: string; field: string; created_at: string };
  Insert: { user_id: string; event: string; item: string; field: string; created_at?: string };
  Update: { user_id?: string; event?: string; item?: string; field?: string; created_at?: string };
  Relationships: [];
};

// Follow-up reminder emails a student turned on (the server alone reads the stop token)
type EmailReminder = {
  Row: { user_id: string; stop_token: string; is_on: boolean; created_at: string };
  Insert: { user_id: string };
  Update: { is_on: boolean };
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Profile;
      research_interests: ResearchInterest;
      user_interests: UserInterest;
      saved_papers: SavedPaper;
      saved_researchers: SavedResearcher;
      recent_searches: RecentSearch;
      student_profiles: StudentProfile;
      student_saves: StudentSave;
      profile_handles: ProfileHandle;
      progress_events: ProgressEventRow;
      email_reminders: EmailReminder;
    };
    Views: Record<string, never>;
    Functions: {
      get_shared_profile: { Args: { p_token: string }; Returns: Json };
      get_shared_profile_by_handle: { Args: { p_handle: string }; Returns: Json };
      claim_profile_handle: { Args: { p_handle: string }; Returns: string };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
