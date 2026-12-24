/**
 * Auto-generated Supabase database types.
 * Regenerated 2026-07-25 (per-exercise strength rank: exercise_ranks, migration 024) via the Supabase MCP `generate_typescript_types` (project chkkpucuiyjdeqgyyszt).
 * DO NOT hand-edit the Database type below — regenerate with:
 *   npx supabase gen types typescript --project-id chkkpucuiyjdeqgyyszt > lib/database.types.ts
 *
 * Named aliases at the bottom of this file provide backward-compatible exports
 * for existing imports across the codebase.
 */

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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_usage: {
        Row: {
          calls: number
          created_at: string
          est_tokens: number
          id: string
          route: string
          updated_at: string
          usage_date: string
          user_id: string
        }
        Insert: {
          calls?: number
          created_at?: string
          est_tokens?: number
          id?: string
          route: string
          updated_at?: string
          usage_date: string
          user_id: string
        }
        Update: {
          calls?: number
          created_at?: string
          est_tokens?: number
          id?: string
          route?: string
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          created_at: string
          description: string
          earned_at: string
          icon: string
          id: string
          name: string
          type: Database["public"]["Enums"]["badge_type"]
          user_id: string
        }
        Insert: {
          created_at?: string
          description: string
          earned_at?: string
          icon: string
          id?: string
          name: string
          type: Database["public"]["Enums"]["badge_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          earned_at?: string
          icon?: string
          id?: string
          name?: string
          type?: Database["public"]["Enums"]["badge_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          page_path: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          page_path?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          page_path?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beta_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      checkins: {
        Row: {
          bed_time: string | null
          created_at: string
          energy: number
          id: string
          logged_date: string
          mood: number
          notes: string | null
          sleep_hours: number
          sleep_quality: number | null
          soreness_areas: string[]
          stress_level: number | null
          user_id: string
          wake_time: string | null
        }
        Insert: {
          bed_time?: string | null
          created_at?: string
          energy: number
          id?: string
          logged_date: string
          mood: number
          notes?: string | null
          sleep_hours: number
          sleep_quality?: number | null
          soreness_areas?: string[]
          stress_level?: number | null
          user_id: string
          wake_time?: string | null
        }
        Update: {
          bed_time?: string | null
          created_at?: string
          energy?: number
          id?: string
          logged_date?: string
          mood?: number
          notes?: string | null
          sleep_hours?: number
          sleep_quality?: number | null
          soreness_areas?: string[]
          stress_level?: number | null
          user_id?: string
          wake_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_sync_health: {
        Row: {
          build_sha: string | null
          dropped_count: number
          failed_count: number
          id: string
          oldest_queued_at: string | null
          queued_count: number
          reported_at: string
          study_build: boolean | null
          superseded_count: number
          synced_count: number
          user_id: string
        }
        Insert: {
          build_sha?: string | null
          dropped_count?: number
          failed_count?: number
          id?: string
          oldest_queued_at?: string | null
          queued_count?: number
          reported_at?: string
          study_build?: boolean | null
          superseded_count?: number
          synced_count?: number
          user_id: string
        }
        Update: {
          build_sha?: string | null
          dropped_count?: number
          failed_count?: number
          id?: string
          oldest_queued_at?: string | null
          queued_count?: number
          reported_at?: string
          study_build?: boolean | null
          superseded_count?: number
          synced_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_sync_health_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_ranks: {
        Row: {
          achieved_at: string
          exercise_id: string
          id: string
          rank: string
          updated_at: string
          user_id: string
        }
        Insert: {
          achieved_at?: string
          exercise_id: string
          id?: string
          rank: string
          updated_at?: string
          user_id: string
        }
        Update: {
          achieved_at?: string
          exercise_id?: string
          id?: string
          rank?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_ranks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_foods: {
        Row: {
          calories: number
          carbs_g: number
          created_at: string
          fat_g: number
          id: string
          macro_highlight: string
          name: string
          protein_g: number
          source_id: string | null
          user_id: string
        }
        Insert: {
          calories: number
          carbs_g: number
          created_at?: string
          fat_g: number
          id?: string
          macro_highlight?: string
          name: string
          protein_g: number
          source_id?: string | null
          user_id: string
        }
        Update: {
          calories?: number
          carbs_g?: number
          created_at?: string
          fat_g?: number
          id?: string
          macro_highlight?: string
          name?: string
          protein_g?: number
          source_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorite_foods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      food_logs: {
        Row: {
          amount_g: number | null
          build_sha: string | null
          calories: number
          carbs_g: number
          created_at: string
          fat_g: number
          fiber_g: number | null
          id: string
          logged_at: string
          logged_date: string
          macros_entered: boolean | null
          meal_type: Database["public"]["Enums"]["meal_type"]
          name: string
          photo_url: string | null
          protein_g: number
          serving_unit: string | null
          servings: number | null
          sodium_mg: number | null
          source: string | null
          source_id: string | null
          study_build: boolean | null
          user_id: string
        }
        Insert: {
          amount_g?: number | null
          build_sha?: string | null
          calories: number
          carbs_g?: number
          created_at?: string
          fat_g?: number
          fiber_g?: number | null
          id?: string
          logged_at?: string
          logged_date: string
          macros_entered?: boolean | null
          meal_type: Database["public"]["Enums"]["meal_type"]
          name: string
          photo_url?: string | null
          protein_g?: number
          serving_unit?: string | null
          servings?: number | null
          sodium_mg?: number | null
          source?: string | null
          source_id?: string | null
          study_build?: boolean | null
          user_id: string
        }
        Update: {
          amount_g?: number | null
          build_sha?: string | null
          calories?: number
          carbs_g?: number
          created_at?: string
          fat_g?: number
          fiber_g?: number | null
          id?: string
          logged_at?: string
          logged_date?: string
          macros_entered?: boolean | null
          meal_type?: Database["public"]["Enums"]["meal_type"]
          name?: string
          photo_url?: string | null
          protein_g?: number
          serving_unit?: string | null
          servings?: number | null
          sodium_mg?: number | null
          source?: string | null
          source_id?: string | null
          study_build?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "food_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_history: {
        Row: {
          fitness_goal: string | null
          goal_calories: number | null
          goal_carbs_g: number | null
          goal_fat_g: number | null
          goal_protein_g: number | null
          goal_weight_kg: number | null
          id: string
          recorded_at: string
          user_id: string
        }
        Insert: {
          fitness_goal?: string | null
          goal_calories?: number | null
          goal_carbs_g?: number | null
          goal_fat_g?: number | null
          goal_protein_g?: number | null
          goal_weight_kg?: number | null
          id?: string
          recorded_at?: string
          user_id: string
        }
        Update: {
          fitness_goal?: string | null
          goal_calories?: number | null
          goal_carbs_g?: number | null
          goal_fat_g?: number | null
          goal_protein_g?: number | null
          goal_weight_kg?: number | null
          id?: string
          recorded_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_templates: {
        Row: {
          created_at: string
          id: string
          items: Json
          meal_type: Database["public"]["Enums"]["meal_type"]
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          items?: Json
          meal_type: Database["public"]["Enums"]["meal_type"]
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: Json
          meal_type?: Database["public"]["Enums"]["meal_type"]
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_templates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      participant_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        Insert: {
          code?: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "participant_codes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rec_events: {
        Row: {
          adopted_at: string | null
          batch_id: string
          build_sha: string | null
          created_at: string
          excluded_count: number
          executed_at: string | null
          id: string
          is_alternative: boolean
          item_id: string
          item_name: string
          item_type: string
          logged_date: string
          position: number
          rec_version: string
          rejected_at: string | null
          shown_at: string
          slot: string
          study_build: boolean | null
          user_id: string
        }
        Insert: {
          adopted_at?: string | null
          batch_id: string
          build_sha?: string | null
          created_at?: string
          excluded_count?: number
          executed_at?: string | null
          id: string
          is_alternative?: boolean
          item_id: string
          item_name: string
          item_type: string
          logged_date: string
          position: number
          rec_version: string
          rejected_at?: string | null
          shown_at: string
          slot: string
          study_build?: boolean | null
          user_id: string
        }
        Update: {
          adopted_at?: string | null
          batch_id?: string
          build_sha?: string | null
          created_at?: string
          excluded_count?: number
          executed_at?: string | null
          id?: string
          is_alternative?: boolean
          item_id?: string
          item_name?: string
          item_type?: string
          logged_date?: string
          position?: number
          rec_version?: string
          rejected_at?: string | null
          shown_at?: string
          slot?: string
          study_build?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rec_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_instructions: {
        Row: {
          created_at: string
          id: string
          instructed_by: string
          item_ids: string[]
          kind: string
          target: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          instructed_by: string
          item_ids?: string[]
          kind: string
          target: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          instructed_by?: string
          item_ids?: string[]
          kind?: string
          target?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_instructions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_goals: {
        Row: {
          created_at: string
          days_per_week: number
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          days_per_week: number
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          days_per_week?: number
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_goals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_menus: {
        Row: {
          created_at: string
          id: string
          items: Json
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          items?: Json
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: Json
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_menus_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_records: {
        Row: {
          achieved_at: string
          achieved_date: string
          created_at: string
          est_1rm: number | null
          exercise_name: string
          id: string
          max_weight_kg: number
          user_id: string
        }
        Insert: {
          achieved_at?: string
          achieved_date: string
          created_at?: string
          est_1rm?: number | null
          exercise_name: string
          id?: string
          max_weight_kg: number
          user_id: string
        }
        Update: {
          achieved_at?: string
          achieved_date?: string
          created_at?: string
          est_1rm?: number | null
          exercise_name?: string
          id?: string
          max_weight_kg?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activity_level: string
          adult_confirmed_at: string | null
          age: number | null
          avatar_url: string | null
          consented_at: string | null
          created_at: string
          dietary_restrictions: string[]
          display_name: string | null
          fitness_goal: string
          goal_calories: number
          goal_carbs_g: number
          goal_fat_g: number
          goal_protein_g: number
          goal_water_ml: number
          goal_weight_kg: number | null
          health_conditions: string[]
          height_cm: number | null
          id: string
          lang: string
          medications: string[]
          migrated_at: string | null
          role: string
          sex: string | null
          study_cohort: string | null
          study_start_at: string | null
          updated_at: string
        }
        Insert: {
          activity_level?: string
          adult_confirmed_at?: string | null
          age?: number | null
          avatar_url?: string | null
          consented_at?: string | null
          created_at?: string
          dietary_restrictions?: string[]
          display_name?: string | null
          fitness_goal?: string
          goal_calories?: number
          goal_carbs_g?: number
          goal_fat_g?: number
          goal_protein_g?: number
          goal_water_ml?: number
          goal_weight_kg?: number | null
          health_conditions?: string[]
          height_cm?: number | null
          id: string
          lang?: string
          medications?: string[]
          migrated_at?: string | null
          role?: string
          sex?: string | null
          study_cohort?: string | null
          study_start_at?: string | null
          updated_at?: string
        }
        Update: {
          activity_level?: string
          adult_confirmed_at?: string | null
          age?: number | null
          avatar_url?: string | null
          consented_at?: string | null
          created_at?: string
          dietary_restrictions?: string[]
          display_name?: string | null
          fitness_goal?: string
          goal_calories?: number
          goal_carbs_g?: number
          goal_fat_g?: number
          goal_protein_g?: number
          goal_water_ml?: number
          goal_weight_kg?: number | null
          health_conditions?: string[]
          height_cm?: number | null
          id?: string
          lang?: string
          medications?: string[]
          migrated_at?: string | null
          role?: string
          sex?: string | null
          study_cohort?: string | null
          study_start_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_send_log: {
        Row: {
          created_at: string
          kind: string
          sent_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          kind: string
          sent_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          kind?: string
          sent_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_send_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          created_at: string
          endpoint: string
          id: string
          keys_auth: string
          keys_p256dh: string
          user_id: string
        }
        Insert: {
          created_at?: string
          endpoint: string
          id?: string
          keys_auth: string
          keys_p256dh: string
          user_id: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: string
          keys_auth?: string
          keys_p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_feedback: {
        Row: {
          category: string | null
          client_id: string
          created_at: string
          id: string
          item_name: string
          item_type: string
          kind: string
          macro_highlight: string | null
          user_id: string
        }
        Insert: {
          category?: string | null
          client_id: string
          created_at?: string
          id?: string
          item_name: string
          item_type: string
          kind: string
          macro_highlight?: string | null
          user_id: string
        }
        Update: {
          category?: string | null
          client_id?: string
          created_at?: string
          id?: string
          item_name?: string
          item_type?: string
          kind?: string
          macro_highlight?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      researcher_access_log: {
        Row: {
          accessed_at: string
          endpoint: string
          filter_user_id: string | null
          id: string
          researcher_id: string
          table_name: string | null
        }
        Insert: {
          accessed_at?: string
          endpoint: string
          filter_user_id?: string | null
          id?: string
          researcher_id: string
          table_name?: string | null
        }
        Update: {
          accessed_at?: string
          endpoint?: string
          filter_user_id?: string | null
          id?: string
          researcher_id?: string
          table_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "researcher_access_log_researcher_id_fkey"
            columns: ["researcher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      steps_logs: {
        Row: {
          id: string
          logged_date: string
          source: string
          steps: number
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          logged_date: string
          source?: string
          steps?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          logged_date?: string
          source?: string
          steps?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "steps_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sus_responses: {
        Row: {
          created_at: string
          id: string
          item_1: number
          item_10: number
          item_2: number
          item_3: number
          item_4: number
          item_5: number
          item_6: number
          item_7: number
          item_8: number
          item_9: number
          total_score: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_1: number
          item_10: number
          item_2: number
          item_3: number
          item_4: number
          item_5: number
          item_6: number
          item_7: number
          item_8: number
          item_9: number
          total_score: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_1?: number
          item_10?: number
          item_2?: number
          item_3?: number
          item_4?: number
          item_5?: number
          item_6?: number
          item_7?: number
          item_8?: number
          item_9?: number
          total_score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sus_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      symptom_logs: {
        Row: {
          action_taken: string | null
          created_at: string
          duration_minutes: number | null
          id: string
          logged_date: string
          note: string | null
          onset_at: string
          related_meal_id: string | null
          related_meal_name: string | null
          related_workout_id: string | null
          related_workout_name: string | null
          severity: number
          symptom_name: string
          trigger_tag: string | null
          user_id: string
        }
        Insert: {
          action_taken?: string | null
          created_at?: string
          duration_minutes?: number | null
          id: string
          logged_date: string
          note?: string | null
          onset_at: string
          related_meal_id?: string | null
          related_meal_name?: string | null
          related_workout_id?: string | null
          related_workout_name?: string | null
          severity: number
          symptom_name: string
          trigger_tag?: string | null
          user_id: string
        }
        Update: {
          action_taken?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          logged_date?: string
          note?: string | null
          onset_at?: string
          related_meal_id?: string | null
          related_meal_name?: string | null
          related_workout_id?: string | null
          related_workout_name?: string | null
          severity?: number
          symptom_name?: string
          trigger_tag?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "symptom_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tdee_estimates: {
        Row: {
          created_at: string
          data_points: number
          estimated_at: string
          id: string
          r_squared: number | null
          tdee_kcal: number
          user_id: string
          window_days: number
        }
        Insert: {
          created_at?: string
          data_points: number
          estimated_at: string
          id?: string
          r_squared?: number | null
          tdee_kcal: number
          user_id: string
          window_days?: number
        }
        Update: {
          created_at?: string
          data_points?: number
          estimated_at?: string
          id?: string
          r_squared?: number | null
          tdee_kcal?: number
          user_id?: string
          window_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "tdee_estimates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_programs: {
        Row: {
          client_id: string
          created_at: string
          data: Json
          id: string
          is_active: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          data: Json
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          data?: Json
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_programs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_challenges: {
        Row: {
          challenge_date: string
          challenge_type: string
          completed_at: string | null
          id: string
          user_id: string
          xp_earned: number
        }
        Insert: {
          challenge_date: string
          challenge_type: string
          completed_at?: string | null
          id?: string
          user_id: string
          xp_earned?: number
        }
        Update: {
          challenge_date?: string
          challenge_type?: string
          completed_at?: string | null
          id?: string
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_challenges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_quests: {
        Row: {
          completed: boolean
          completed_at: string | null
          id: string
          quest_date: string
          quest_type: string
          user_id: string
          xp_earned: number
        }
        Insert: {
          completed?: boolean
          completed_at?: string | null
          id?: string
          quest_date: string
          quest_type: string
          user_id: string
          xp_earned?: number
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          id?: string
          quest_date?: string
          quest_type?: string
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_quests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_ranks: {
        Row: {
          highest_rank: string
          id: string
          total_xp: number
          updated_at: string
          user_id: string
        }
        Insert: {
          highest_rank?: string
          id?: string
          total_xp?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          highest_rank?: string
          id?: string
          total_xp?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_ranks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_titles: {
        Row: {
          awarded_at: string
          display_name: string
          id: string
          title_key: string
          user_id: string
        }
        Insert: {
          awarded_at?: string
          display_name: string
          id?: string
          title_key: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          display_name?: string
          id?: string
          title_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_titles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vital_logs: {
        Row: {
          created_at: string
          diastolic: number | null
          glucose_context: string | null
          glucose_mg_dl: number | null
          hba1c_percent: number | null
          hdl_mg_dl: number | null
          id: string
          kind: string
          ldl_mg_dl: number | null
          logged_date: string
          notes: string | null
          systolic: number | null
          total_chol_mg_dl: number | null
          triglycerides_mg_dl: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          diastolic?: number | null
          glucose_context?: string | null
          glucose_mg_dl?: number | null
          hba1c_percent?: number | null
          hdl_mg_dl?: number | null
          id: string
          kind: string
          ldl_mg_dl?: number | null
          logged_date: string
          notes?: string | null
          systolic?: number | null
          total_chol_mg_dl?: number | null
          triglycerides_mg_dl?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          diastolic?: number | null
          glucose_context?: string | null
          glucose_mg_dl?: number | null
          hba1c_percent?: number | null
          hdl_mg_dl?: number | null
          id?: string
          kind?: string
          ldl_mg_dl?: number | null
          logged_date?: string
          notes?: string | null
          systolic?: number | null
          total_chol_mg_dl?: number | null
          triglycerides_mg_dl?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vital_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      water_logs: {
        Row: {
          id: string
          logged_date: string
          total_ml: number
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          logged_date: string
          total_ml?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          logged_date?: string
          total_ml?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "water_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_challenges: {
        Row: {
          completed_at: string | null
          created_at: string
          goal_days: number
          id: string
          progress_days: number
          updated_at: string
          user_id: string
          week_start: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          goal_days?: number
          id?: string
          progress_days?: number
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          goal_days?: number
          id?: string
          progress_days?: number
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_challenges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_reports: {
        Row: {
          avg_calories: number | null
          frictions: string[]
          generated_at: string
          hydration_score: number | null
          id: string
          next_week_target: string
          protein_pct: number | null
          strengths: string[]
          user_id: string
          week_start: string
          weight_delta: number | null
          workout_days: number | null
        }
        Insert: {
          avg_calories?: number | null
          frictions?: string[]
          generated_at?: string
          hydration_score?: number | null
          id?: string
          next_week_target?: string
          protein_pct?: number | null
          strengths?: string[]
          user_id: string
          week_start: string
          weight_delta?: number | null
          workout_days?: number | null
        }
        Update: {
          avg_calories?: number | null
          frictions?: string[]
          generated_at?: string
          hydration_score?: number | null
          id?: string
          next_week_target?: string
          protein_pct?: number | null
          strengths?: string[]
          user_id?: string
          week_start?: string
          weight_delta?: number | null
          workout_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "weekly_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weight_logs: {
        Row: {
          build_sha: string | null
          created_at: string
          id: string
          logged_at: string
          logged_date: string
          study_build: boolean | null
          user_id: string
          weight_kg: number
        }
        Insert: {
          build_sha?: string | null
          created_at?: string
          id?: string
          logged_at?: string
          logged_date: string
          study_build?: boolean | null
          user_id: string
          weight_kg: number
        }
        Update: {
          build_sha?: string | null
          created_at?: string
          id?: string
          logged_at?: string
          logged_date?: string
          study_build?: boolean | null
          user_id?: string
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "weight_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_logs: {
        Row: {
          build_sha: string | null
          category: Database["public"]["Enums"]["workout_category"]
          created_at: string
          duration_min: number | null
          id: string
          logged_at: string
          logged_date: string
          muscle_part: Database["public"]["Enums"]["muscle_part"] | null
          name: string
          notes: string | null
          reps: number | null
          set_details: Json | null
          sets: number | null
          study_build: boolean | null
          user_id: string
          weight_kg: number | null
        }
        Insert: {
          build_sha?: string | null
          category?: Database["public"]["Enums"]["workout_category"]
          created_at?: string
          duration_min?: number | null
          id?: string
          logged_at?: string
          logged_date: string
          muscle_part?: Database["public"]["Enums"]["muscle_part"] | null
          name: string
          notes?: string | null
          reps?: number | null
          set_details?: Json | null
          sets?: number | null
          study_build?: boolean | null
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          build_sha?: string | null
          category?: Database["public"]["Enums"]["workout_category"]
          created_at?: string
          duration_min?: number | null
          id?: string
          logged_at?: string
          logged_date?: string
          muscle_part?: Database["public"]["Enums"]["muscle_part"] | null
          name?: string
          notes?: string | null
          reps?: number | null
          set_details?: Json | null
          sets?: number | null
          study_build?: boolean | null
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      increment_ai_usage: {
        Args: { p_est_tokens?: number; p_route: string }
        Returns: undefined
      }
    }
    Enums: {
      badge_type:
        | "streak3"
        | "streak7"
        | "streak30"
        | "water_goal"
        | "calorie_goal"
        | "workout_master"
        | "pr_achieved"
        | "first_food"
        | "first_workout"
        | "vitals_week"
      meal_type: "breakfast" | "lunch" | "dinner" | "snack"
      muscle_part: "chest" | "back" | "legs" | "shoulders" | "arms" | "abs"
      workout_category: "strength" | "cardio" | "flexibility" | "other"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      badge_type: [
        "streak3",
        "streak7",
        "streak30",
        "water_goal",
        "calorie_goal",
        "workout_master",
        "pr_achieved",
        "first_food",
        "first_workout",
        "vitals_week",
      ],
      meal_type: ["breakfast", "lunch", "dinner", "snack"],
      muscle_part: ["chest", "back", "legs", "shoulders", "arms", "abs"],
      workout_category: ["strength", "cardio", "flexibility", "other"],
    },
  },
} as const

// ── Backward-compatible named type aliases ──────────────────────────────────
// Existing codebase imports these by name; keep them in sync with the
// generated Database type above.

export type MealTypeEnum      = Database["public"]["Enums"]["meal_type"]
export type WorkoutCatEnum    = Database["public"]["Enums"]["workout_category"]
export type MusclePartEnum    = Database["public"]["Enums"]["muscle_part"]
export type BadgeTypeEnum     = Database["public"]["Enums"]["badge_type"]
export type FitnessGoalEnum   = "weight_loss" | "muscle_gain" | "maintenance" | "endurance" | "flexibility"
export type ActivityLevelEnum = "sedentary" | "lightly_active" | "moderately_active" | "very_active" | "extra_active"
export type ProfileRole       = "participant" | "researcher"

export type ProfileRow           = Database["public"]["Tables"]["profiles"]["Row"]
export type FoodLogRow           = Database["public"]["Tables"]["food_logs"]["Row"]
export type WorkoutLogRow        = Database["public"]["Tables"]["workout_logs"]["Row"]
export type WeightLogRow         = Database["public"]["Tables"]["weight_logs"]["Row"]
export type WaterLogRow          = Database["public"]["Tables"]["water_logs"]["Row"]
export type BadgeRow             = Database["public"]["Tables"]["badges"]["Row"]
export type PersonalRecordRow    = Database["public"]["Tables"]["personal_records"]["Row"]
export type CheckinRow           = Database["public"]["Tables"]["checkins"]["Row"]
export type TrainingProgramRow   = Database["public"]["Tables"]["training_programs"]["Row"]
export type WeeklyReportRow      = Database["public"]["Tables"]["weekly_reports"]["Row"]
export type WeeklyChallengeRow   = Database["public"]["Tables"]["weekly_challenges"]["Row"]
export type TdeeEstimateRow      = Database["public"]["Tables"]["tdee_estimates"]["Row"]
export type RecommendationFeedbackRow = Database["public"]["Tables"]["recommendation_feedback"]["Row"]
export type FavoriteFoodRow      = Database["public"]["Tables"]["favorite_foods"]["Row"]
export type MealTemplateRow      = Database["public"]["Tables"]["meal_templates"]["Row"]
export type AiUsageRow           = Database["public"]["Tables"]["ai_usage"]["Row"]
export type PushSubscriptionRow  = Database["public"]["Tables"]["push_subscriptions"]["Row"]
export type StepsLogRow          = Database["public"]["Tables"]["steps_logs"]["Row"]
export type SusResponseRow       = Database["public"]["Tables"]["sus_responses"]["Row"]
export type BetaFeedbackRow      = Database["public"]["Tables"]["beta_feedback"]["Row"]
export type UserRankRow          = Database["public"]["Tables"]["user_ranks"]["Row"]
export type UserQuestRow         = Database["public"]["Tables"]["user_quests"]["Row"]
export type UserChallengeRow     = Database["public"]["Tables"]["user_challenges"]["Row"]
export type UserTitleRow         = Database["public"]["Tables"]["user_titles"]["Row"]
export type ExerciseRankRow      = Database["public"]["Tables"]["exercise_ranks"]["Row"]
export type ExerciseRankInsert   = Database["public"]["Tables"]["exercise_ranks"]["Insert"]

export type FoodLogInsert           = Database["public"]["Tables"]["food_logs"]["Insert"]
export type WorkoutLogInsert        = Database["public"]["Tables"]["workout_logs"]["Insert"]
export type WeightLogInsert         = Database["public"]["Tables"]["weight_logs"]["Insert"]
export type WaterLogInsert          = Database["public"]["Tables"]["water_logs"]["Insert"]
export type BadgeInsert             = Database["public"]["Tables"]["badges"]["Insert"]
export type PersonalRecordInsert    = Database["public"]["Tables"]["personal_records"]["Insert"]
export type CheckinInsert           = Database["public"]["Tables"]["checkins"]["Insert"]
export type TrainingProgramInsert   = Database["public"]["Tables"]["training_programs"]["Insert"]
export type WeeklyReportInsert      = Database["public"]["Tables"]["weekly_reports"]["Insert"]
export type WeeklyChallengeInsert   = Database["public"]["Tables"]["weekly_challenges"]["Insert"]
export type TdeeEstimateInsert      = Database["public"]["Tables"]["tdee_estimates"]["Insert"]
export type RecommendationFeedbackInsert = Database["public"]["Tables"]["recommendation_feedback"]["Insert"]
export type FavoriteFoodInsert      = Database["public"]["Tables"]["favorite_foods"]["Insert"]
export type MealTemplateInsert      = Database["public"]["Tables"]["meal_templates"]["Insert"]
export type AiUsageInsert           = Database["public"]["Tables"]["ai_usage"]["Insert"]
export type StepsLogInsert          = Database["public"]["Tables"]["steps_logs"]["Insert"]
export type SusResponseInsert       = Database["public"]["Tables"]["sus_responses"]["Insert"]
export type BetaFeedbackInsert      = Database["public"]["Tables"]["beta_feedback"]["Insert"]
export type UserRankInsert          = Database["public"]["Tables"]["user_ranks"]["Insert"]
export type UserQuestInsert         = Database["public"]["Tables"]["user_quests"]["Insert"]
export type UserChallengeInsert     = Database["public"]["Tables"]["user_challenges"]["Insert"]
export type UserTitleInsert         = Database["public"]["Tables"]["user_titles"]["Insert"]

export type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"]

// Migration 008 table — now part of the generated Database type above.
export type ResearcherAccessLogInsert =
  Database["public"]["Tables"]["researcher_access_log"]["Insert"]
