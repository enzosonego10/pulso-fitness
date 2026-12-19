import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const openAiKey = Deno.env.get('OPENAI_API_KEY');
  if (!authorization || !supabaseUrl || !anonKey) return json({ error: 'Autenticação Supabase não configurada.' }, 401);
  if (!openAiKey) return json({ error: 'A chave do serviço de IA ainda não foi configurada.' }, 503);

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return json({ error: 'Faça login para gerar uma ficha.' }, 401);

  let prompt: string;
  try {
    const payload = await request.json();
    prompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
  } catch {
    return json({ error: 'O corpo da solicitação não é JSON válido.' }, 400);
  }
  if (prompt.length < 8 || prompt.length > 1600) return json({ error: 'Descreva o treino em 8 a 1600 caracteres.' }, 400);

  const { data: catalog, error: catalogError } = await supabase
    .from('exercises')
    .select('id,name,muscle_group')
    .order('id')
    .limit(600);
  if (catalogError || !catalog?.length) return json({ error: 'Não foi possível consultar a biblioteca de exercícios.' }, 503);

  const catalogById = new Map(catalog.map((exercise) => [String(exercise.id), exercise]));
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + openAiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      temperature: 0.3,
      messages: [
        {
          role: 'system',
          content: 'Monte uma sugestão de treino de musculação segura e equilibrada usando somente IDs do catálogo fornecido. Retorne JSON com name e exercise_ids (array com todos os exercícios necessários, sem limite fixo de quantidade e somente com IDs existentes). Distribua grupos musculares e volume de modo razoável, considere nível, frequência, tempo, equipamento e limitações descritos. Para menores de 18 anos, use volume conservador, sem máximas, falha forçada, restrições alimentares ou práticas extremas e recomende acompanhamento adulto/profissional. Isto é uma sugestão e não substitui um profissional de educação física.',
        },
        {
          role: 'user',
          content: JSON.stringify({ request: prompt, catalog }),
        },
      ],
    }),
  });
  if (!response.ok) return json({ error: 'O serviço de IA não conseguiu gerar a sugestão.' }, 502);

  let generated: { name?: unknown; exercise_ids?: unknown };
  try {
    const result = await response.json();
    generated = JSON.parse(result.choices?.[0]?.message?.content || '{}');
  } catch {
    return json({ error: 'A resposta da IA veio em um formato inválido.' }, 502);
  }
  const ids = Array.isArray(generated.exercise_ids)
    ? [...new Set(generated.exercise_ids.map(String))].filter((id) => catalogById.has(id))
    : [];
  if (!ids.length) return json({ error: 'A sugestão não continha exercícios válidos da biblioteca.' }, 502);

  return json({
    name: typeof generated.name === 'string' ? generated.name.slice(0, 80) : 'Ficha sugerida pela IA',
    exercises: ids.map((id) => {
      const exercise = catalogById.get(id)!;
      return { id, nome: exercise.name, grupo_muscular: exercise.muscle_group, subgrupo: null };
    }),
  });
});
