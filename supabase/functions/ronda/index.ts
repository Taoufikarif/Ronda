// Fonction Supabase « ronda » : identifie le joueur, puis laisse l'arbitre (core.js) décider.
import { createClient } from 'npm:@supabase/supabase-js@2';
// @ts-ignore : moteur assemblé depuis online/ et services/
import { handleRequest, OnlineError } from './core.js';

const secretKey = (): string => {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  return keys ? JSON.parse(keys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
};
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

const save = async (table: any, expected: number, views: unknown): Promise<boolean> => {
  const { data, error } = await db.rpc('ronda_save', { p_table: table, p_expected: expected, p_views: views });
  if (error) throw error;
  return data === true;
};
const find = async (column: 'id' | 'code', value: string): Promise<any> => {
  let query = db.from('ronda_tables').select('data').eq(column, value);
  if (column === 'code') query = query.neq('status', 'finished');
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data?.data ?? null;
};
const store = {
  create: (table: any, views: unknown) => save(table, 0, views),
  save,
  byId: (id: string) => (/^[0-9a-f-]{36}$/i.test(id) ? find('id', id) : Promise.resolve(null)),
  byCode: (code: string) => find('code', code),
};

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: HEADERS });
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return reply({ error: 'not_signed_in' }, 401);
    const request = await req.json().catch(() => null);
    return reply({ view: await handleRequest(request, data.user.id, store) });
  } catch (e) {
    if (e instanceof OnlineError) return reply({ error: (e as any).code }, 409);
    console.error(e);
    return reply({ error: 'server' }, 500);
  }
});
