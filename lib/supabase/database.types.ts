export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      activity_events: {
        Row: {
          created_at: string;
          day: string;
          group_id: string;
          id: string;
          kind: string;
          payload: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          day: string;
          group_id: string;
          id?: string;
          kind: string;
          payload?: NonNullable<Json>;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          day?: string;
          group_id?: string;
          id?: string;
          kind?: string;
          payload?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_events_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_limits: {
        Row: {
          app_daily_requests: number;
          id: boolean;
          per_user_question_runs: number;
          per_user_summaries: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          app_daily_requests: number;
          id?: boolean;
          per_user_question_runs: number;
          per_user_summaries: number;
          updated_at?: string;
        };
        Update: {
          app_daily_requests?: number;
          id?: boolean;
          per_user_question_runs?: number;
          per_user_summaries?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_usage: {
        Row: {
          app_day: string;
          created_at: string;
          day: string;
          id: string;
          input_tokens: number | null;
          model: string | null;
          operation: string;
          output_tokens: number | null;
          provider: string | null;
          requests: number;
          status: string;
          updated_at: string;
          user_id: string;
          ai_usage_counts: boolean | null;
        };
        ComputedFields: "ai_usage_counts";
        Insert: {
          app_day: string;
          created_at?: string;
          day: string;
          id?: string;
          input_tokens?: number | null;
          model?: string | null;
          operation: string;
          output_tokens?: number | null;
          provider?: string | null;
          requests?: number;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          app_day?: string;
          created_at?: string;
          day?: string;
          id?: string;
          input_tokens?: number | null;
          model?: string | null;
          operation?: string;
          output_tokens?: number | null;
          provider?: string | null;
          requests?: number;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      assessments: {
        Row: {
          completed_at: string | null;
          created_at: string;
          date: string;
          description: string | null;
          id: string;
          kind: string;
          subject_id: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          date: string;
          description?: string | null;
          id?: string;
          kind: string;
          subject_id: string;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          date?: string;
          description?: string | null;
          id?: string;
          kind?: string;
          subject_id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessments_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      attempt_answers: {
        Row: {
          attempt_id: string;
          correct: boolean | null;
          created_at: string;
          id: string;
          marked: boolean;
          question_id: string;
          response: Json | null;
          self_assessment: string | null;
          time_ms: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_id: string;
          correct?: boolean | null;
          created_at?: string;
          id?: string;
          marked?: boolean;
          question_id: string;
          response?: Json | null;
          self_assessment?: string | null;
          time_ms?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          attempt_id?: string;
          correct?: boolean | null;
          created_at?: string;
          id?: string;
          marked?: boolean;
          question_id?: string;
          response?: Json | null;
          self_assessment?: string | null;
          time_ms?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attempt_answers_attempt_id_user_id_fkey";
            columns: ["attempt_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "test_attempts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "attempt_answers_question_id_user_id_fkey";
            columns: ["question_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      document_chunks: {
        Row: {
          created_at: string;
          document_id: string;
          id: string;
          page: number;
          position: number;
          text: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          document_id: string;
          id?: string;
          page: number;
          position: number;
          text: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          document_id?: string;
          id?: string;
          page?: number;
          position?: number;
          text?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "document_chunks_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      documents: {
        Row: {
          content_hash: string | null;
          created_at: string;
          excluded_pages: number[];
          file_id: string | null;
          id: string;
          language: string;
          notebook_page_id: string | null;
          page_count: number | null;
          pages_approx: boolean;
          status: string;
          updated_at: string;
          used_ocr: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content_hash?: string | null;
          created_at?: string;
          excluded_pages?: number[];
          file_id?: string | null;
          id?: string;
          language?: string;
          notebook_page_id?: string | null;
          page_count?: number | null;
          pages_approx?: boolean;
          status?: string;
          updated_at?: string;
          used_ocr?: boolean;
          user_id?: string;
        };
        Update: {
          content_hash?: string | null;
          created_at?: string;
          excluded_pages?: number[];
          file_id?: string | null;
          id?: string;
          language?: string;
          notebook_page_id?: string | null;
          page_count?: number | null;
          pages_approx?: boolean;
          status?: string;
          updated_at?: string;
          used_ocr?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "documents_file_id_user_id_fkey";
            columns: ["file_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "files";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "documents_notebook_page_fkey";
            columns: ["notebook_page_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notebook_pages";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      extension_events: {
        Row: {
          created_at: string;
          ends_at: string | null;
          id: string;
          kind: string;
          notes: string | null;
          place: string | null;
          project_id: string;
          starts_at: string;
          title: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          kind?: string;
          notes?: string | null;
          place?: string | null;
          project_id: string;
          starts_at: string;
          title: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          kind?: string;
          notes?: string | null;
          place?: string | null;
          project_id?: string;
          starts_at?: string;
          title?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "extension_events_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "extension_projects";
            referencedColumns: ["id"];
          },
        ];
      };
      extension_hours: {
        Row: {
          activity: string;
          created_at: string;
          id: string;
          minutes: number;
          project_id: string;
          task_id: string | null;
          updated_at: string;
          user_id: string;
          worked_on: string;
        };
        ComputedFields: never;
        Insert: {
          activity: string;
          created_at?: string;
          id?: string;
          minutes: number;
          project_id: string;
          task_id?: string | null;
          updated_at?: string;
          user_id?: string;
          worked_on: string;
        };
        Update: {
          activity?: string;
          created_at?: string;
          id?: string;
          minutes?: number;
          project_id?: string;
          task_id?: string | null;
          updated_at?: string;
          user_id?: string;
          worked_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extension_hours_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "extension_projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "extension_hours_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "extension_tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      extension_members: {
        Row: {
          joined_at: string;
          project_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          joined_at?: string;
          project_id: string;
          user_id: string;
        };
        Update: {
          joined_at?: string;
          project_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extension_members_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "extension_projects";
            referencedColumns: ["id"];
          },
        ];
      };
      extension_photos: {
        Row: {
          caption: string | null;
          created_at: string;
          id: string;
          mime_type: string;
          project_id: string;
          size_bytes: number;
          storage_path: string;
          taken_at: string;
          updated_at: string;
          uploaded_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          caption?: string | null;
          created_at?: string;
          id?: string;
          mime_type: string;
          project_id: string;
          size_bytes: number;
          storage_path: string;
          taken_at?: string;
          updated_at?: string;
          uploaded_at?: string | null;
          user_id?: string;
        };
        Update: {
          caption?: string | null;
          created_at?: string;
          id?: string;
          mime_type?: string;
          project_id?: string;
          size_bytes?: number;
          storage_path?: string;
          taken_at?: string;
          updated_at?: string;
          uploaded_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extension_photos_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "extension_projects";
            referencedColumns: ["id"];
          },
        ];
      };
      extension_projects: {
        Row: {
          advisor: string | null;
          archived_at: string | null;
          created_at: string;
          due_date: string | null;
          id: string;
          invite_code: string;
          name: string;
          required_hours: number;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          advisor?: string | null;
          archived_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          id?: string;
          invite_code?: string;
          name: string;
          required_hours?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          advisor?: string | null;
          archived_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          id?: string;
          invite_code?: string;
          name?: string;
          required_hours?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      extension_task_assignees: {
        Row: {
          created_at: string;
          project_id: string;
          task_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          project_id: string;
          task_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          project_id?: string;
          task_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extension_task_assignees_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "extension_projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "extension_task_assignees_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "extension_tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      extension_tasks: {
        Row: {
          created_at: string;
          done_at: string | null;
          due_date: string | null;
          id: string;
          label: string | null;
          label_color: string | null;
          notes: string | null;
          position: number;
          project_id: string;
          status: string;
          title: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done_at?: string | null;
          due_date?: string | null;
          id?: string;
          label?: string | null;
          label_color?: string | null;
          notes?: string | null;
          position?: number;
          project_id: string;
          status?: string;
          title: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          done_at?: string | null;
          due_date?: string | null;
          id?: string;
          label?: string | null;
          label_color?: string | null;
          notes?: string | null;
          position?: number;
          project_id?: string;
          status?: string;
          title?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "extension_tasks_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "extension_projects";
            referencedColumns: ["id"];
          },
        ];
      };
      files: {
        Row: {
          created_at: string;
          extension_project_id: string | null;
          id: string;
          kind: string;
          mime_type: string;
          name: string;
          sha256: string;
          size_bytes: number;
          storage_path: string;
          subject_id: string | null;
          updated_at: string;
          uploaded_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          extension_project_id?: string | null;
          id?: string;
          kind: string;
          mime_type: string;
          name: string;
          sha256: string;
          size_bytes: number;
          storage_path: string;
          subject_id?: string | null;
          updated_at?: string;
          uploaded_at?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          extension_project_id?: string | null;
          id?: string;
          kind?: string;
          mime_type?: string;
          name?: string;
          sha256?: string;
          size_bytes?: number;
          storage_path?: string;
          subject_id?: string | null;
          updated_at?: string;
          uploaded_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "files_extension_project_fkey";
            columns: ["extension_project_id"];
            isOneToOne: false;
            referencedRelation: "extension_projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "files_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      focus_sessions: {
        Row: {
          actual_min: number;
          completed: boolean;
          created_at: string;
          ended_at: string;
          id: string;
          kind: string;
          planned_min: number;
          started_at: string;
          subject_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          actual_min: number;
          completed?: boolean;
          created_at?: string;
          ended_at: string;
          id?: string;
          kind?: string;
          planned_min: number;
          started_at: string;
          subject_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          actual_min?: number;
          completed?: boolean;
          created_at?: string;
          ended_at?: string;
          id?: string;
          kind?: string;
          planned_min?: number;
          started_at?: string;
          subject_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "focus_sessions_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      goals: {
        Row: {
          completed_at: string | null;
          created_at: string;
          date: string;
          duration_min: number | null;
          id: string;
          subject_id: string | null;
          time_of_day: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          date: string;
          duration_min?: number | null;
          id?: string;
          subject_id?: string | null;
          time_of_day?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          date?: string;
          duration_min?: number | null;
          id?: string;
          subject_id?: string | null;
          time_of_day?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      group_join_failures: {
        Row: {
          at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          user_id: string;
        };
        Update: {
          at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      group_members: {
        Row: {
          group_id: string;
          joined_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          joined_at?: string;
          user_id: string;
        };
        Update: {
          group_id?: string;
          joined_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      groups: {
        Row: {
          admin_id: string | null;
          created_at: string;
          id: string;
          invite_code: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_id?: string | null;
          created_at?: string;
          id?: string;
          invite_code: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          admin_id?: string | null;
          created_at?: string;
          id?: string;
          invite_code?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notebook_images: {
        Row: {
          created_at: string;
          id: string;
          mime_type: string;
          page_id: string;
          size_bytes: number;
          storage_path: string;
          updated_at: string;
          uploaded_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          mime_type: string;
          page_id: string;
          size_bytes: number;
          storage_path: string;
          updated_at?: string;
          uploaded_at?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          mime_type?: string;
          page_id?: string;
          size_bytes?: number;
          storage_path?: string;
          updated_at?: string;
          uploaded_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notebook_images_page_id_user_id_fkey";
            columns: ["page_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notebook_pages";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      notebook_pages: {
        Row: {
          background: string;
          created_at: string;
          edited_at: string;
          elements: NonNullable<Json>;
          id: string;
          notebook_id: string;
          position: number;
          strokes: NonNullable<Json>;
          updated_at: string;
          user_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          background?: string;
          created_at?: string;
          edited_at?: string;
          elements?: NonNullable<Json>;
          id?: string;
          notebook_id: string;
          position: number;
          strokes?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
          version?: number;
        };
        Update: {
          background?: string;
          created_at?: string;
          edited_at?: string;
          elements?: NonNullable<Json>;
          id?: string;
          notebook_id?: string;
          position?: number;
          strokes?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "notebook_pages_notebook_id_user_id_fkey";
            columns: ["notebook_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notebooks";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      notebooks: {
        Row: {
          created_at: string;
          edited_at: string;
          id: string;
          subject_id: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          edited_at?: string;
          id?: string;
          subject_id?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          edited_at?: string;
          id?: string;
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notebooks_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          ai_notice_accepted_at: string | null;
          avatar_path: string | null;
          course: string;
          created_at: string;
          daily_focus_goal_min: number;
          focus_animation: boolean;
          focus_breath_text: boolean;
          focus_sound: string;
          focus_volume: number;
          id: string;
          institution: string;
          name: string;
          notify_assessments: boolean;
          notify_group: boolean;
          notify_study: boolean;
          onboarding_completed_at: string | null;
          semester: number | null;
          show_in_ranking: boolean;
          theme: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          ai_notice_accepted_at?: string | null;
          avatar_path?: string | null;
          course?: string;
          created_at?: string;
          daily_focus_goal_min?: number;
          focus_animation?: boolean;
          focus_breath_text?: boolean;
          focus_sound?: string;
          focus_volume?: number;
          id: string;
          institution?: string;
          name?: string;
          notify_assessments?: boolean;
          notify_group?: boolean;
          notify_study?: boolean;
          onboarding_completed_at?: string | null;
          semester?: number | null;
          show_in_ranking?: boolean;
          theme?: string;
          updated_at?: string;
        };
        Update: {
          ai_notice_accepted_at?: string | null;
          avatar_path?: string | null;
          course?: string;
          created_at?: string;
          daily_focus_goal_min?: number;
          focus_animation?: boolean;
          focus_breath_text?: boolean;
          focus_sound?: string;
          focus_volume?: number;
          id?: string;
          institution?: string;
          name?: string;
          notify_assessments?: boolean;
          notify_group?: boolean;
          notify_study?: boolean;
          onboarding_completed_at?: string | null;
          semester?: number | null;
          show_in_ranking?: boolean;
          theme?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_rank_snapshots: {
        Row: {
          group_id: string;
          position: number;
          user_id: string;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          position: number;
          user_id: string;
          week_start: string;
        };
        Update: {
          group_id?: string;
          position?: number;
          user_id?: string;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_rank_snapshots_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      push_sent: {
        Row: {
          day: string;
          kind: string;
          sent_at: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          kind: string;
          sent_at?: string;
          title: string;
          user_id: string;
        };
        Update: {
          day?: string;
          kind?: string;
          sent_at?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          answer: NonNullable<Json>;
          batch_key: string | null;
          created_at: string;
          difficulty: string;
          document_id: string | null;
          explanation: string;
          id: string;
          model: string | null;
          options: Json | null;
          origin: string;
          provider: string | null;
          source: Json | null;
          statement: string;
          status: string;
          subject_id: string | null;
          summary_id: string | null;
          topic: string;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer: NonNullable<Json>;
          batch_key?: string | null;
          created_at?: string;
          difficulty: string;
          document_id?: string | null;
          explanation?: string;
          id?: string;
          model?: string | null;
          options?: Json | null;
          origin?: string;
          provider?: string | null;
          source?: Json | null;
          statement: string;
          status?: string;
          subject_id?: string | null;
          summary_id?: string | null;
          topic: string;
          type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          answer?: NonNullable<Json>;
          batch_key?: string | null;
          created_at?: string;
          difficulty?: string;
          document_id?: string | null;
          explanation?: string;
          id?: string;
          model?: string | null;
          options?: Json | null;
          origin?: string;
          provider?: string | null;
          source?: Json | null;
          statement?: string;
          status?: string;
          subject_id?: string | null;
          summary_id?: string | null;
          topic?: string;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "questions_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "questions_summary_id_user_id_fkey";
            columns: ["summary_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "summaries";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      subject_topics: {
        Row: {
          created_at: string;
          done: boolean;
          id: string;
          position: number;
          subject_id: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done?: boolean;
          id?: string;
          position?: number;
          subject_id: string;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          done?: boolean;
          id?: string;
          position?: number;
          subject_id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subject_topics_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      subjects: {
        Row: {
          archived: boolean;
          color: string;
          created_at: string;
          icon: string | null;
          id: string;
          name: string;
          professor: string | null;
          schedule_slots: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          color: string;
          created_at?: string;
          icon?: string | null;
          id?: string;
          name: string;
          professor?: string | null;
          schedule_slots?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived?: boolean;
          color?: string;
          created_at?: string;
          icon?: string | null;
          id?: string;
          name?: string;
          professor?: string | null;
          schedule_slots?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      summaries: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          detail: string;
          document_ids: string[];
          edited_by_user: boolean;
          focus: string | null;
          id: string;
          input_key: string | null;
          model: string | null;
          provider: string | null;
          subject_id: string | null;
          title: string;
          updated_at: string;
          user_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          content: NonNullable<Json>;
          created_at?: string;
          detail: string;
          document_ids?: string[];
          edited_by_user?: boolean;
          focus?: string | null;
          id?: string;
          input_key?: string | null;
          model?: string | null;
          provider?: string | null;
          subject_id?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
          version?: number;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          detail?: string;
          document_ids?: string[];
          edited_by_user?: boolean;
          focus?: string | null;
          id?: string;
          input_key?: string | null;
          model?: string | null;
          provider?: string | null;
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "summaries_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      test_attempts: {
        Row: {
          completed: boolean;
          created_at: string;
          finished_at: string | null;
          id: string;
          mode: string;
          question_ids: string[];
          score: number | null;
          started_at: string;
          test_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed?: boolean;
          created_at?: string;
          finished_at?: string | null;
          id?: string;
          mode: string;
          question_ids: string[];
          score?: number | null;
          started_at?: string;
          test_id: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          completed?: boolean;
          created_at?: string;
          finished_at?: string | null;
          id?: string;
          mode?: string;
          question_ids?: string[];
          score?: number | null;
          started_at?: string;
          test_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "test_attempts_test_id_user_id_fkey";
            columns: ["test_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "tests";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      tests: {
        Row: {
          config: NonNullable<Json>;
          created_at: string;
          id: string;
          question_ids: string[];
          subject_id: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          config?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          question_ids: string[];
          subject_id?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          config?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          question_ids?: string[];
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tests_subject_id_user_id_fkey";
            columns: ["subject_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
    };
    Views: {
      focus_days: {
        Row: {
          day: string | null;
          minutes: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      ai_remaining: {
        Args: Record<PropertyKey, never>;
        Returns: {
          app_open: boolean;
          question_runs: number;
          summaries: number;
        }[];
      };
      ai_reserve: { Args: { p_operation: string; p_requests: number }; Returns: string };
      ai_settle: {
        Args: {
          p_id: string;
          p_input_tokens: number;
          p_model: string;
          p_ok: boolean;
          p_output_tokens: number;
          p_provider: string;
          p_requests: number;
        };
        Returns: undefined;
      };
      ai_usage_counts: {
        Args: {
          u: Omit<
            Database["public"]["Tables"]["ai_usage"]["Row"],
            Database["public"]["Tables"]["ai_usage"]["ComputedFields"]
          >;
        };
        Returns: boolean;
      };
      can_delete_extension_photo: { Args: { p_name: string }; Returns: boolean };
      can_read_extension_object: { Args: { p_bucket: string; p_name: string }; Returns: boolean };
      clean_invite_code: { Args: { p_code: string }; Returns: string };
      create_group: {
        Args: { p_name: string };
        Returns: {
          id: string;
          invite_code: string;
          name: string;
        }[];
      };
      current_streak: { Args: { p_day: string; p_user: string }; Returns: number };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      extension_project_preview: {
        Args: { p_code: string };
        Returns: {
          advisor: string;
          due_date: string;
          initials: string[];
          is_member: boolean;
          member_count: number;
          name: string;
        }[];
      };
      extension_team: {
        Args: { p_project: string };
        Returns: {
          avatar_path: string;
          is_coordinator: boolean;
          is_me: boolean;
          is_member: boolean;
          joined_at: string;
          minutes: number;
          name: string;
          user_id: string;
        }[];
      };
      group_activity: {
        Args: { p_limit?: number };
        Returns: {
          at: string;
          avatar_path: string;
          id: string;
          is_me: boolean;
          kind: string;
          name: string;
          payload: Json;
          user_id: string;
        }[];
      };
      group_leaderboard: {
        Args: { p_group: string; p_period: string };
        Returns: {
          avatar_path: string;
          focus_minutes: number;
          goals: number;
          hidden: boolean;
          is_me: boolean;
          name: string;
          points: number;
          streak: number;
          tests: number;
          user_id: string;
        }[];
      };
      group_preview: {
        Args: { p_code: string };
        Returns: {
          initials: string[];
          member_count: number;
          name: string;
        }[];
      };
      is_extension_member: { Args: { p_project: string }; Returns: boolean };
      join_extension_project: { Args: { p_code: string }; Returns: string };
      join_group: { Args: { p_code: string; p_switch?: boolean }; Returns: string };
      leave_extension_project: { Args: { p_project: string }; Returns: undefined };
      leave_group: { Args: Record<PropertyKey, never>; Returns: undefined };
      my_group: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          invite_code: string;
          is_admin: boolean;
          member_count: number;
          name: string;
        }[];
      };
      my_group_id: { Args: Record<PropertyKey, never>; Returns: string };
      my_group_members: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          is_admin: boolean;
          is_me: boolean;
          joined_at: string;
          name: string;
          user_id: string;
        }[];
      };
      my_storage_objects: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket_id: string;
          name: string;
        }[];
      };
      new_invite_code: { Args: { p_name: string }; Returns: string };
      push_rank_overtakes: {
        Args: Record<PropertyKey, never>;
        Returns: {
          back_to: number;
          missing: number;
          passer: string;
          user_id: string;
        }[];
      };
      ranking_period_start: { Args: { p_period: string; p_today: string }; Returns: string };
      refresh_goals_event: { Args: { p_day: string; p_user: string }; Returns: undefined };
      refresh_streak_event: { Args: { p_day: string; p_user: string }; Returns: undefined };
      remove_extension_member: { Args: { p_project: string; p_user: string }; Returns: undefined };
      remove_group_member: { Args: { p_user: string }; Returns: undefined };
      rename_group: { Args: { p_name: string }; Returns: undefined };
      renew_extension_code: { Args: { p_project: string }; Returns: string };
      renew_invite_code: { Args: Record<PropertyKey, never>; Returns: string };
      require_extension_coordinator: { Args: { p_project: string }; Returns: undefined };
      require_group_admin: { Args: Record<PropertyKey, never>; Returns: string };
      save_extraction: {
        Args: {
          p_chunks: Json;
          p_content_hash: string;
          p_document: string;
          p_page_count: number;
          p_pages_approx: boolean;
          p_used_ocr: boolean;
        };
        Returns: undefined;
      };
      save_notebook: {
        Args: { p_edited_at: string; p_id: string; p_subject: string; p_title: string };
        Returns: {
          applied: boolean;
          saved_edited_at: string;
        }[];
      };
      save_notebook_page: {
        Args: {
          p_background: string;
          p_edited_at: string;
          p_elements: Json;
          p_id: string;
          p_notebook: string;
          p_position: number;
          p_strokes: Json;
        };
        Returns: {
          applied: boolean;
          saved_edited_at: string;
          saved_version: number;
        }[];
      };
      save_push_subscription: { Args: { p_auth: string; p_endpoint: string; p_p256dh: string }; Returns: undefined };
      shows_in_ranking: { Args: { p_user: string }; Returns: boolean };
      sp_day: { Args: { p_at: string }; Returns: string };
      storage_used: { Args: Record<PropertyKey, never>; Returns: number };
      streak_days: {
        Args: { p_from: string; p_to: string; p_user: string };
        Returns: {
          day: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
