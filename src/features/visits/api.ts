import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type VisitRow = Database['public']['Tables']['visits']['Row'];

export type SaveVisitInput = {
  /** Con id se edita; sin id se crea. */
  id?: string;
  /** 'YYYY-MM-DD'; puede estar en el futuro (visita planeada, D159). */
  startDate: string;
  /** 'YYYY-MM-DD'; null = hasta nuevo aviso. */
  endDate: string | null;
  title?: string | null;
  emoji?: string | null;
  place?: string | null;
  note?: string | null;
};

const VISITS_LIMIT = 1000;

/** Todas las visitas de la pareja (pasadas, en curso y planeadas), de la más reciente a la más antigua. */
export async function fetchVisits(coupleId: string): Promise<VisitRow[]> {
  const { data, error } = await supabase
    .from('visits')
    .select('*')
    .eq('couple_id', coupleId)
    .order('start_date', { ascending: false })
    .limit(VISITS_LIMIT);
  if (error) throw error;
  return data ?? [];
}

/** Crea o edita una visita (RPC `save_visit`). */
export async function saveVisit(input: SaveVisitInput): Promise<VisitRow> {
  const { data, error } = await supabase.rpc('save_visit', {
    p_start_date: input.startDate,
    // Sin fin (hasta nuevo aviso) se omite: el default de la función es null.
    p_end_date: input.endDate ?? undefined,
    p_title: input.title || undefined,
    p_emoji: input.emoji || undefined,
    p_place: input.place || undefined,
    p_note: input.note || undefined,
    p_id: input.id,
  });
  if (error) throw error;
  return data as VisitRow;
}

export async function deleteVisit(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_visit', { p_id: id });
  if (error) throw error;
}
