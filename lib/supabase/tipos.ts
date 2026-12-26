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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      ajustes: {
        Row: {
          colores: string[]
          demora: string
          id: boolean
          instagram: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          colores?: string[]
          demora?: string
          id?: boolean
          instagram?: string
          whatsapp?: string
        }
        Update: {
          colores?: string[]
          demora?: string
          id?: boolean
          instagram?: string
          whatsapp?: string
        }
        Relationships: []
      }
      banners: {
        Row: {
          acento: string
          boton: string
          enlace: string
          imagen: string
          imagen_alt: string
          lugar: string
          texto: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          acento?: string
          boton?: string
          enlace?: string
          imagen?: string
          imagen_alt?: string
          lugar: string
          texto?: string
          titulo: string
        }
        Update: {
          acento?: string
          boton?: string
          enlace?: string
          imagen?: string
          imagen_alt?: string
          lugar?: string
          texto?: string
          titulo?: string
        }
        Relationships: []
      }
      combinaciones: {
        Row: {
          colores: string[]
          foto: string
          id: string
          nombre: string
          orden: number
          producto_id: string
        }
        ComputedFields: never
        Insert: {
          colores: string[]
          foto: string
          id?: string
          nombre: string
          orden: number
          producto_id: string
        }
        Update: {
          colores?: string[]
          foto?: string
          id?: string
          nombre?: string
          orden?: number
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "combinaciones_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      costos: {
        Row: {
          actualizado_en: string
          comision_pct: number
          consumo_watts: number
          fallas_pct: number
          ganancia_pct: number
          precio_kilo: number | null
          precio_kwh: number | null
          precio_maquina: number
          user_id: string
          valor_hora: number | null
          vida_util_horas: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          comision_pct?: number
          consumo_watts?: number
          fallas_pct?: number
          ganancia_pct?: number
          precio_kilo?: number | null
          precio_kwh?: number | null
          precio_maquina?: number
          user_id?: string
          valor_hora?: number | null
          vida_util_horas?: number
        }
        Update: {
          actualizado_en?: string
          comision_pct?: number
          consumo_watts?: number
          fallas_pct?: number
          ganancia_pct?: number
          precio_kilo?: number | null
          precio_kwh?: number | null
          precio_maquina?: number
          user_id?: string
          valor_hora?: number | null
          vida_util_horas?: number
        }
        Relationships: []
      }
      fotos: {
        Row: {
          alto: number
          ancho: number
          archivo: string
          id: string
          orden: number
          producto_id: string
        }
        ComputedFields: never
        Insert: {
          alto: number
          ancho: number
          archivo: string
          id?: string
          orden: number
          producto_id: string
        }
        Update: {
          alto?: number
          ancho?: number
          archivo?: string
          id?: string
          orden?: number
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fotos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos: {
        Row: {
          creado_en: string
          detalle: string
          fecha: string
          id: string
          monto: number
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          detalle: string
          fecha?: string
          id?: string
          monto: number
          tipo: string
          user_id?: string
        }
        Update: {
          creado_en?: string
          detalle?: string
          fecha?: string
          id?: string
          monto?: number
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      partes: {
        Row: {
          altura_mm: number
          color: string
          giro_x: number
          giro_y: number
          giro_z: number
          id: string
          modelo: string
          nombre: string
          orden: number
          producto_id: string
          superficie_mm2: number
        }
        ComputedFields: never
        Insert: {
          altura_mm?: number
          color?: string
          giro_x?: number
          giro_y?: number
          giro_z?: number
          id?: string
          modelo: string
          nombre: string
          orden: number
          producto_id: string
          superficie_mm2: number
        }
        Update: {
          altura_mm?: number
          color?: string
          giro_x?: number
          giro_y?: number
          giro_z?: number
          id?: string
          modelo?: string
          nombre?: string
          orden?: number
          producto_id?: string
          superficie_mm2?: number
        }
        Relationships: [
          {
            foreignKeyName: "partes_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      portada: {
        Row: {
          carpeta: string | null
          firma: string
          id: boolean
          piezas: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          carpeta?: string | null
          firma?: string
          id?: boolean
          piezas?: NonNullable<Json>
        }
        Update: {
          carpeta?: string | null
          firma?: string
          id?: boolean
          piezas?: NonNullable<Json>
        }
        Relationships: []
      }
      productos: {
        Row: {
          actualizado_en: string
          alto_mm: number | null
          ancho_mm: number | null
          creado_en: string
          foto: string
          frase: string
          id: string
          nombre: string
          orden: number
          precio: number | null
          precio_anterior: number | null
          profundo_mm: number | null
          publicado: boolean
          publicado_en: string | null
          slug: string
          texto_cerca: string
          texto_colores: string
          texto_impresion: string
          texto_medidas: string
          texto_partes: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          alto_mm?: number | null
          ancho_mm?: number | null
          creado_en?: string
          foto?: string
          frase?: string
          id?: string
          nombre: string
          orden?: number
          precio?: number | null
          precio_anterior?: number | null
          profundo_mm?: number | null
          publicado?: boolean
          publicado_en?: string | null
          slug: string
          texto_cerca?: string
          texto_colores?: string
          texto_impresion?: string
          texto_medidas?: string
          texto_partes?: string
        }
        Update: {
          actualizado_en?: string
          alto_mm?: number | null
          ancho_mm?: number | null
          creado_en?: string
          foto?: string
          frase?: string
          id?: string
          nombre?: string
          orden?: number
          precio?: number | null
          precio_anterior?: number | null
          profundo_mm?: number | null
          publicado?: boolean
          publicado_en?: string | null
          slug?: string
          texto_cerca?: string
          texto_colores?: string
          texto_impresion?: string
          texto_medidas?: string
          texto_partes?: string
        }
        Relationships: []
      }
    }
    Views: {
      balance: {
        Row: {
          egresos: number | null
          ingresos: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      guardar_producto: { Args: { datos: Json }; Returns: string }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
