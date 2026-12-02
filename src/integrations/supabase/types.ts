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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      configuracoes: {
        Row: {
          chave_pix: string | null
          cidade_recebedor: string | null
          fuso_horario: string
          id: number
          mensagem_cobranca: string | null
          nome_recebedor: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chave_pix?: string | null
          cidade_recebedor?: string | null
          fuso_horario?: string
          id?: number
          mensagem_cobranca?: string | null
          nome_recebedor?: string | null
          updated_at?: string
        }
        Update: {
          chave_pix?: string | null
          cidade_recebedor?: string | null
          fuso_horario?: string
          id?: number
          mensagem_cobranca?: string | null
          nome_recebedor?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      itens_venda: {
        Row: {
          id: string
          preco_unitario: number
          produto_id: string
          produto_nome: string
          quantidade: number
          subtotal: number
          venda_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          preco_unitario: number
          produto_id: string
          produto_nome: string
          quantidade: number
          subtotal: number
          venda_id: string
        }
        Update: {
          id?: string
          preco_unitario?: number
          produto_id?: string
          produto_nome?: string
          quantidade?: number
          subtotal?: number
          venda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itens_venda_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_venda_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      militares: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome_completo: string | null
          nome_guerra: string
          pelotao_secao: string | null
          posto_graduacao: string
          telefone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome_completo?: string | null
          nome_guerra: string
          pelotao_secao?: string | null
          posto_graduacao: string
          telefone: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome_completo?: string | null
          nome_guerra?: string
          pelotao_secao?: string | null
          posto_graduacao?: string
          telefone?: string
          updated_at?: string
        }
        Relationships: []
      }
      pagamentos: {
        Row: {
          cancelado_em: string | null
          created_at: string
          forma: string
          id: string
          militar_id: string
          motivo_cancelamento: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          created_at?: string
          forma: string
          id?: string
          militar_id: string
          motivo_cancelamento?: string | null
          status?: string
          valor: number
        }
        Update: {
          cancelado_em?: string | null
          created_at?: string
          forma?: string
          id?: string
          militar_id?: string
          motivo_cancelamento?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_militar_id_fkey"
            columns: ["militar_id"]
            isOneToOne: false
            referencedRelation: "militares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_militar_id_fkey"
            columns: ["militar_id"]
            isOneToOne: false
            referencedRelation: "saldos_fiado"
            referencedColumns: ["militar_id"]
          },
        ]
      }
      produtos: {
        Row: {
          ativo: boolean
          categoria: string
          created_at: string
          estoque: number | null
          id: string
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria: string
          created_at?: string
          estoque?: number | null
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string
          created_at?: string
          estoque?: number | null
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      configuracoes: {
        Row: {
          chave_pix: string | null
          cidade_recebedor: string | null
          fuso_horario: string
          id: number
          mensagem_cobranca: string | null
          nome_recebedor: string | null
          updated_at: string
        }
        Insert: {
          chave_pix?: string | null
          cidade_recebedor?: string | null
          fuso_horario?: string
          id?: number
          mensagem_cobranca?: string | null
          nome_recebedor?: string | null
          updated_at?: string
        }
        Update: {
          chave_pix?: string | null
          cidade_recebedor?: string | null
          fuso_horario?: string
          id?: number
          mensagem_cobranca?: string | null
          nome_recebedor?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      itens_venda: {
        Row: {
          id: string
          preco_unitario: number
          produto_id: string
          produto_nome: string
          quantidade: number
          subtotal: number
          venda_id: string
        }
        Insert: {
          id?: string
          preco_unitario: number
          produto_id: string
          produto_nome: string
          quantidade: number
          subtotal: number
          venda_id: string
        }
        Update: {
          id?: string
          preco_unitario?: number
          produto_id?: string
          produto_nome?: string
          quantidade?: number
          subtotal?: number
          venda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itens_venda_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_venda_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          cancelado_em: string | null
          created_at: string
          forma: string
          id: string
          militar_id: string
          motivo_cancelamento: string | null
          status: string
          valor: number
        }
        Insert: {
          cancelado_em?: string | null
          created_at?: string
          forma: string
          id?: string
          militar_id: string
          motivo_cancelamento?: string | null
          status?: string
          valor: number
        }
        Update: {
          cancelado_em?: string | null
          created_at?: string
          forma?: string
          id?: string
          militar_id?: string
          motivo_cancelamento?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_militar_id_fkey"
            columns: ["militar_id"]
            isOneToOne: false
            referencedRelation: "militares"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas: {
        Row: {
          cancelada_em: string | null
          created_at: string
          forma_pagamento: string
          id: string
          militar_id: string | null
          motivo_cancelamento: string | null
          status: string
          total: number
        }
        Insert: {
          cancelada_em?: string | null
          created_at?: string
          forma_pagamento: string
          id?: string
          militar_id?: string | null
          motivo_cancelamento?: string | null
          status?: string
          total?: number
        }
        Update: {
          cancelada_em?: string | null
          created_at?: string
          forma_pagamento?: string
          id?: string
          militar_id?: string | null
          motivo_cancelamento?: string | null
          status?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendas_militar_id_fkey"
            columns: ["militar_id"]
            isOneToOne: false
            referencedRelation: "militares"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      saldos_fiado: {
        Row: {
          ativo: boolean | null
          militar_id: string | null
          nome_guerra: string | null
          posto_graduacao: string | null
          saldo: number | null
          telefone: string | null
          total_fiado: number | null
          total_pago: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      cancelar_pagamento: {
        Args: { p_motivo: string; p_pagamento_id: string }
        Returns: undefined
      }
      cancelar_venda: {
        Args: { p_motivo: string; p_venda_id: string }
        Returns: undefined
      }
      registrar_pagamento: {
        Args: { p_forma: string; p_militar_id: string; p_valor: number }
        Returns: string
      }
      registrar_venda: {
        Args: { p_forma: string; p_itens: Json; p_militar_id?: string }
        Returns: string
      }
      saldo_militar: { Args: { p_militar_id: string }; Returns: number }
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
