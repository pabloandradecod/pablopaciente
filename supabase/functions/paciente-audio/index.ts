// Edge Function "paciente-audio": link temporário (1 hora) de uma mensagem de voz do Dr. Pablo.
// Só responde a quem tem token + chave do aparelho válidos, e só para mensagens daquele paciente
// (checado no banco por paciente_audio). Os áudios ficam num bucket privado.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resposta({ erro: "Método não permitido." }, 405);
  let corpo: any;
  try {
    corpo = await req.json();
  } catch {
    return resposta({ erro: "Pedido inválido." }, 400);
  }
  const { token, chave, id } = corpo ?? {};
  if (typeof token !== "string" || typeof chave !== "string" || typeof id !== "string" || token.length < 32 || chave.length < 16 || !/^[0-9a-f-]{36}$/i.test(id)) {
    return resposta({ erro: "Acesso inválido." }, 403);
  }
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: caminho, error } = await admin.rpc("paciente_audio", { p_token: token, p_chave: chave, p_id: id });
  if (error || !caminho) return resposta({ erro: "Acesso inválido." }, 403);
  const { data, error: e2 } = await admin.storage.from("audios-pablo").createSignedUrl(caminho, 3600);
  if (e2) return resposta({ erro: "Não foi possível abrir o áudio." }, 500);
  return resposta({ url: data.signedUrl });
});
