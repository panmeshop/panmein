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
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          updated_at: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          updated_at?: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          updated_at?: string
          used_at?: string | null
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          code_hash: string
          consumed: boolean
          created_at: string
          email: string
          expires_at: string
          id: string
          purpose: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          consumed?: boolean
          created_at?: string
          email: string
          expires_at: string
          id?: string
          purpose: string
        }
        Update: {
          code_hash?: string
          consumed?: boolean
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          purpose?: string
        }
        Relationships: []
      }
      pan_searches: {
        Row: {
          aadhaar_last4: string
          amount: number | null
          api_route: string | null
          client_txn_id: string | null
          completed_at: string | null
          created_at: string
          customer_name: string | null
          id: string
          pan_number: string | null
          refund_reason: string | null
          refund_status: string
          refunded_at: string | null
          response_data: Json | null
          status: string
          tracking_id: string | null
          txn_ref: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aadhaar_last4: string
          amount?: number | null
          api_route?: string | null
          client_txn_id?: string | null
          completed_at?: string | null
          created_at?: string
          customer_name?: string | null
          id?: string
          pan_number?: string | null
          refund_reason?: string | null
          refund_status?: string
          refunded_at?: string | null
          response_data?: Json | null
          status?: string
          tracking_id?: string | null
          txn_ref?: string | null
          user_id: string
        }
        Update: {
          aadhaar_last4?: string
          amount?: number | null
          api_route?: string | null
          client_txn_id?: string | null
          completed_at?: string | null
          created_at?: string
          customer_name?: string | null
          id?: string
          pan_number?: string | null
          refund_reason?: string | null
          refund_status?: string
          refunded_at?: string | null
          response_data?: Json | null
          status?: string
          tracking_id?: string | null
          txn_ref?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          first_search_at: string | null
          full_name: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_search_at?: string | null
          full_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          first_search_at?: string | null
          full_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      registration_payments: {
        Row: {
          amount: number
          consumed_at: string | null
          created_at: string
          created_user_id: string | null
          email: string
          failed_at: string | null
          full_name: string | null
          gateway_order_id: string | null
          id: string
          merchant_order_id: string
          mobile: string | null
          paid_at: string | null
          payment_url: string | null
          response_data: Json | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          consumed_at?: string | null
          created_at?: string
          created_user_id?: string | null
          email: string
          failed_at?: string | null
          full_name?: string | null
          gateway_order_id?: string | null
          id?: string
          merchant_order_id: string
          mobile?: string | null
          paid_at?: string | null
          payment_url?: string | null
          response_data?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          consumed_at?: string | null
          created_at?: string
          created_user_id?: string | null
          email?: string
          failed_at?: string | null
          full_name?: string | null
          gateway_order_id?: string | null
          id?: string
          merchant_order_id?: string
          mobile?: string | null
          paid_at?: string | null
          payment_url?: string | null
          response_data?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      telegram_links: {
        Row: {
          chat_id: number | null
          created_at: string
          first_name: string | null
          link_token: string
          linked_at: string | null
          status: string
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id?: number | null
          created_at?: string
          first_name?: string | null
          link_token: string
          linked_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          chat_id?: number | null
          created_at?: string
          first_name?: string | null
          link_token?: string
          linked_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_topups: {
        Row: {
          amount: number
          created_at: string
          failed_at: string | null
          gateway: string
          gateway_order_id: string | null
          id: string
          merchant_order_id: string
          paid_at: string | null
          payable_amount: number | null
          payment_url: string | null
          response_data: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          failed_at?: string | null
          gateway?: string
          gateway_order_id?: string | null
          id?: string
          merchant_order_id: string
          paid_at?: string | null
          payable_amount?: number | null
          payment_url?: string | null
          response_data?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          failed_at?: string | null
          gateway?: string
          gateway_order_id?: string | null
          id?: string
          merchant_order_id?: string
          paid_at?: string | null
          payable_amount?: number | null
          payment_url?: string | null
          response_data?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          note: string | null
          ref_txn_id: string | null
          search_id: string | null
          status: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          ref_txn_id?: string | null
          search_id?: string | null
          status?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          ref_txn_id?: string | null
          search_id?: string | null
          status?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          balance: number
          created_at: string
          low_balance_notified: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          low_balance_notified?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          low_balance_notified?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_delete_apk: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_failed_searches_today: {
        Args: Record<PropertyKey, never>
        Returns: {
          aadhaar_last4: string
          created_at: string
          full_name: string
          id: string
          phone: string
          reason: string
        }[]
      }
      admin_get_api_route: {
        Args: Record<PropertyKey, never>
        Returns: {
          route: string
          version: number
        }[]
      }
      admin_get_apk: {
        Args: Record<PropertyKey, never>
        Returns: {
          path: string
          updated_at: string
          url: string
        }[]
      }
      admin_get_notification: {
        Args: Record<PropertyKey, never>
        Returns: {
          banner: string
          enabled: boolean
          version: number
        }[]
      }
      admin_get_panfinder: {
        Args: Record<PropertyKey, never>
        Returns: {
          enabled: boolean
          message: string
          version: number
        }[]
      }
      admin_get_panfinder_visible: {
        Args: Record<PropertyKey, never>
        Returns: {
          version: number
          visible: boolean
        }[]
      }
      admin_get_registration_fee: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          enabled: boolean
          version: number
        }[]
      }
      admin_get_route_auto: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      admin_get_support_number: {
        Args: Record<PropertyKey, never>
        Returns: {
          number: string
          version: number
        }[]
      }
      admin_get_sweet_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          flag_enabled: boolean
          flowers_enabled: boolean
          song_enabled: boolean
          song_url: string
          version: number
        }[]
      }
      admin_list_users: {
        Args: { p_search?: string }
        Returns: {
          balance: number
          created_at: string
          email: string
          full_name: string
          phone: string
          user_id: string
        }[]
      }
      admin_list_users_page: {
        Args: { p_page?: number; p_search?: string }
        Returns: Json
      }
      admin_set_api_route: { Args: { p_route: string }; Returns: number }
      admin_set_apk: {
        Args: { p_path: string; p_url: string }
        Returns: string
      }
      admin_set_min_topup: { Args: { p_amount: number }; Returns: number }
      admin_set_notification_banner: {
        Args: { p_banner: string }
        Returns: number
      }
      admin_set_notification_enabled: {
        Args: { p_enabled: boolean }
        Returns: boolean
      }
      admin_set_pan_charge: { Args: { p_amount: number }; Returns: number }
      admin_set_panfinder_enabled: {
        Args: { p_enabled: boolean }
        Returns: boolean
      }
      admin_set_panfinder_message: {
        Args: { p_message: string }
        Returns: number
      }
      admin_set_panfinder_visible: {
        Args: { p_visible: boolean }
        Returns: boolean
      }
      admin_set_registration_fee: {
        Args: { p_amount: number; p_enabled: boolean }
        Returns: {
          amount: number
          enabled: boolean
          version: number
        }[]
      }
      admin_set_route_auto: { Args: { p_enabled: boolean }; Returns: boolean }
      admin_set_support_number: { Args: { p_number: string }; Returns: number }
      admin_set_sweet_flag: {
        Args: { p_key: string; p_value: Json }
        Returns: number
      }
      admin_set_wallet_gateway: { Args: { p_gateway: string }; Returns: string }
      admin_today_history: {
        Args: Record<PropertyKey, never>
        Returns: {
          aadhaar_last4: string
          api_route: string
          created_at: string
          full_name: string
          id: string
          pan_number: string
          phone: string
          refund_status: string
          status: string
        }[]
      }
      admin_today_provider_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          api_route: string
          success_count: number
          total_count: number
        }[]
      }
      admin_wallet_adjust: {
        Args: {
          p_amount: number
          p_note: string
          p_type: string
          p_user_id: string
        }
        Returns: {
          balance: number
        }[]
      }
      get_api_route: {
        Args: Record<PropertyKey, never>
        Returns: {
          route: string
          version: number
        }[]
      }
      get_api_route_auto: { Args: Record<PropertyKey, never>; Returns: boolean }
      get_apk: {
        Args: Record<PropertyKey, never>
        Returns: {
          updated_at: string
          url: string
        }[]
      }
      get_min_topup: { Args: Record<PropertyKey, never>; Returns: number }
      get_notification: {
        Args: Record<PropertyKey, never>
        Returns: {
          banner: string
          enabled: boolean
          version: number
        }[]
      }
      get_pan_charge: { Args: Record<PropertyKey, never>; Returns: number }
      get_panfinder_gate: {
        Args: Record<PropertyKey, never>
        Returns: {
          enabled: boolean
          message: string
          version: number
        }[]
      }
      get_panfinder_visible: {
        Args: Record<PropertyKey, never>
        Returns: {
          version: number
          visible: boolean
        }[]
      }
      get_registration_fee: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          enabled: boolean
          version: number
        }[]
      }
      get_support_number: {
        Args: Record<PropertyKey, never>
        Returns: {
          number: string
          version: number
        }[]
      }
      get_sweet_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          flag_enabled: boolean
          flowers_enabled: boolean
          song_enabled: boolean
          song_url: string
          version: number
        }[]
      }
      get_wallet_gateway: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      pan_reconcile_stuck_searches: {
        Args: { p_older_than_minutes?: number }
        Returns: number
      }
      pan_search_complete: {
        Args: {
          p_pan: string
          p_response: Json
          p_search_id: string
          p_tracking: string
        }
        Returns: undefined
      }
      pan_search_debit: {
        Args: {
          p_aadhaar: string
          p_amount: number
          p_client_txn_id: string
          p_txn_ref: string
        }
        Returns: {
          balance: number
          reused: boolean
          search_id: string
          txn_ref: string
        }[]
      }
      pan_search_refund: {
        Args: { p_reason: string; p_search_id: string }
        Returns: {
          already_refunded: boolean
          balance: number
        }[]
      }
      wallet_topup_credit: {
        Args: {
          p_amount: number
          p_gateway_order_id: string
          p_merchant_order_id: string
          p_paid_at: string
          p_response: Json
        }
        Returns: {
          balance: number
          credited: boolean
          user_id: string
        }[]
      }
      wallet_topup_mark_status: {
        Args: {
          p_merchant_order_id: string
          p_response: Json
          p_status: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
