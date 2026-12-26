export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      artifacts: {
        Row: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
      characters: {
        Row: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
      child_profiles: {
        Row: {
          data: NonNullable<Json>
          onboarding_complete: boolean
          revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          onboarding_complete?: boolean
          revision?: number
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          onboarding_complete?: boolean
          revision?: number
          user_id?: string
        }
        Relationships: []
      }
      child_voice_sessions: {
        Row: {
          caller_text: string
          context_notes: Json | null
          created_at: string
          finalized: boolean
          id: string
          knowledge_status: string
          opening_interest: string | null
          seconds: number | null
          status: string
          transcript: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          caller_text?: string
          context_notes?: Json | null
          created_at?: string
          finalized?: boolean
          id: string
          knowledge_status?: string
          opening_interest?: string | null
          seconds?: number | null
          status?: string
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          caller_text?: string
          context_notes?: Json | null
          created_at?: string
          finalized?: boolean
          id?: string
          knowledge_status?: string
          opening_interest?: string | null
          seconds?: number | null
          status?: string
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      generation_cooldowns: {
        Row: {
          cooldown_ms: number
          last_generated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cooldown_ms?: number
          last_generated_at?: string | null
          user_id: string
        }
        Update: {
          cooldown_ms?: number
          last_generated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      generation_jobs: {
        Row: {
          error: string | null
          id: string
          started_at: string
          status: string
          story_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          id?: string
          started_at?: string
          status: string
          story_id?: string | null
          user_id: string
        }
        Update: {
          error?: string | null
          id?: string
          started_at?: string
          status?: string
          story_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      knowledge_tags: {
        Row: {
          added_at: string | null
          category: string
          deleted: boolean
          key: string
          source: string
          text: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string | null
          category: string
          deleted?: boolean
          key: string
          source?: string
          text: string
          updated_at?: string
          user_id: string
        }
        Update: {
          added_at?: string | null
          category?: string
          deleted?: boolean
          key?: string
          source?: string
          text?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      locations: {
        Row: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
      parent_chat_messages: {
        Row: {
          client_id: string
          created_at: string
          id: string
          parts: NonNullable<Json>
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          parts: NonNullable<Json>
          role: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      parent_chat_turns: {
        Row: {
          created_at: string
          finished_at: string | null
          id: string
          request_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finished_at?: string | null
          id?: string
          request_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          id?: string
          request_id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sphere_story_requests: {
        Row: {
          confirmed_text: string
          created_at: string
          creating_at: string | null
          elapsed: number
          finished: boolean
          finished_at: string | null
          id: string
          job_id: string | null
          playback_outcome: string | null
          scene: number
          status: string
          story_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_text: string
          created_at?: string
          creating_at?: string | null
          elapsed?: number
          finished?: boolean
          finished_at?: string | null
          id: string
          job_id?: string | null
          playback_outcome?: string | null
          scene?: number
          status?: string
          story_id?: string | null
          user_id: string
        }
        Update: {
          confirmed_text?: string
          created_at?: string
          creating_at?: string | null
          elapsed?: number
          finished?: boolean
          finished_at?: string | null
          id?: string
          job_id?: string | null
          playback_outcome?: string | null
          scene?: number
          status?: string
          story_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sphere_story_requests_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "child_voice_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stories: {
        Row: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          position: number
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
      story_entities: {
        Row: {
          entity_id: string
          kind: string
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          kind: string
          story_id: string
          user_id: string
        }
        Update: {
          entity_id?: string
          kind?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_entities_user_id_story_id_fkey"
            columns: ["user_id", "story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      story_narration: {
        Row: {
          created_at: string
          manual_retries: number
          path: string | null
          scene: number
          status: string
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          manual_retries?: number
          path?: string | null
          scene: number
          status: string
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          manual_retries?: number
          path?: string | null
          scene?: number
          status?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_narration_user_id_story_id_fkey"
            columns: ["user_id", "story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      story_scenes: {
        Row: {
          data: NonNullable<Json>
          position: number
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          position: number
          story_id: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          position?: number
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_scenes_user_id_story_id_fkey"
            columns: ["user_id", "story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      voice_profiles: {
        Row: {
          data: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      world_memory: {
        Row: {
          data: NonNullable<Json>
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          position: number
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          position?: number
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      begin_parent_chat: {
        Args: { p_client_id: string; p_request: string; p_text: string }
        Returns: string
      }
      begin_story: {
        Args: { p_cooldown_ms: number; p_user: string }
        Returns: string
      }
      begin_voice_dialogue: { Args: { p_run: string }; Returns: undefined }
      claim_sphere_story: {
        Args: { p_cooldown_ms: number; p_request: string; p_user: string }
        Returns: string
      }
      claim_story_narration: {
        Args: { p_scene: number; p_story: string }
        Returns: boolean
      }
      claim_voice_knowledge: {
        Args: { p_before_story?: boolean; p_run: string }
        Returns: Json
      }
      clear_account_data: { Args: { p_scope: string }; Returns: undefined }
      complete_introduction: {
        Args: { p_age: number; p_interests: Json; p_name: string }
        Returns: undefined
      }
      delete_own_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      end_parent_chat: {
        Args: { p_request: string; p_status?: string }
        Returns: undefined
      }
      fail_story: {
        Args: { p_job: string; p_request?: string }
        Returns: undefined
      }
      finish_parent_chat: {
        Args: { p_client_id: string; p_text: string; p_turn: string }
        Returns: string
      }
      finish_parent_command: {
        Args: {
          p_client_id: string
          p_tags: Json
          p_text: string
          p_turn: string
        }
        Returns: string
      }
      finish_sphere_story: {
        Args: {
          p_job: string
          p_request: string
          p_story: string
          p_user: string
          p_world: Json
        }
        Returns: undefined
      }
      finish_sphere_story_with_narration: {
        Args: {
          p_audio_status: string
          p_job: string
          p_request: string
          p_story: string
          p_user: string
          p_world: Json
        }
        Returns: undefined
      }
      finish_story: {
        Args: { p_job: string; p_story: string; p_user: string; p_world: Json }
        Returns: undefined
      }
      finish_story_narration: {
        Args: { p_scene: number; p_status: string; p_story: string }
        Returns: undefined
      }
      finish_voice_knowledge: {
        Args: { p_run: string; p_status: string }
        Returns: undefined
      }
      mutate_knowledge: {
        Args: {
          p_category: string
          p_deleted?: boolean
          p_key: string
          p_text: string
        }
        Returns: undefined
      }
      read_universe: { Args: Record<PropertyKey, never>; Returns: Json }
      request_sphere_story: {
        Args: { p_confirmed_text: string; p_run: string }
        Returns: string
      }
      reset_universe: { Args: Record<PropertyKey, never>; Returns: undefined }
      retry_story_narration: {
        Args: { p_scene: number; p_story: string }
        Returns: boolean
      }
      save_voice_knowledge: {
        Args: { p_run: string; p_tags: Json }
        Returns: undefined
      }
      save_voice_memory: {
        Args: { p_context_notes: Json; p_run: string; p_tags: Json }
        Returns: undefined
      }
      update_voice_dialogue: {
        Args: {
          p_finalized?: boolean
          p_opening_interest?: string
          p_run: string
          p_seconds?: number
          p_status?: string
          p_text: string
          p_transcript?: Json
        }
        Returns: undefined
      }
      write_universe: {
        Args: { p_import?: boolean; p_user: string; p_world: Json }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
