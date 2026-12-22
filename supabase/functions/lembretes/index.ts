// Edge Function "lembretes": avisa o paciente na hora do exercício (notificação do celular).
// - enviar: chamada pelo agendador do banco (cabeçalho com segredo do cofre).
// - confirmar / adiar: chamadas pelo próprio aparelho, identificado pelo endereço secreto de notificação dele.
// - GET ?hora=08:00&dias=0123456&ate=AAAAMMDD: arquivo de calendário, para o celular que não aceita notificação do site.
// O aviso nunca leva nome nem dado de saúde.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SITE = "https://pablopaciente.com.br/";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const rpc = async (nome: string, args = {}) => {
  const { data, error } = await admin.rpc(nome, args);
  if (error) throw new Error(`${nome}: ${error.message}`);
  return data;
};

const FRASES = [
  ["Hora do seu exercício", "São poucos minutos. Eu te guio por aqui."],
  ["Bora se mexer um pouquinho?", "Sua rotina está pronta. Devagar e com capricho."],
  ["Um tempinho para você", "Para o que está fazendo e vem fazer sua rotina comigo."],
  ["Passei para te lembrar", "Seu exercício de hoje está te esperando."],
  ["Combinado é combinado", "Vem fazer a rotina de hoje. Eu fico contando para você."],
];

// Cria as chaves de envio na primeira vez e guarda no cofre.
async function cofre() {
  let c = await rpc("lembretes_cofre");
  if (!c.vapid_privada) {
    const k = webpush.generateVAPIDKeys();
    await rpc("lembretes_guardar_chaves", { p_publica: k.publicKey, p_privada: k.privateKey });
    c = await rpc("lembretes_cofre");
  }
  return c;
}

type Aparelho = { id?: string; endpoint: string; p256dh: string; auth: string };
async function mandar(a: Aparelho, corpo: object, c: Record<string, string>) {
  const d = webpush.generateRequestDetails({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(corpo), {
    vapidDetails: { subject: SITE, publicKey: c.vapid_publica, privateKey: c.vapid_privada },
    TTL: 3600, urgency: "high", topic: "exercicio",
  });
  const r = await fetch(d.endpoint, { method: "POST", headers: d.headers as HeadersInit, body: d.body, signal: AbortSignal.timeout(10000), redirect: "error" });
  await r.body?.cancel();
  return r.status;
}

function calendario(u: URL) {
  const hora = u.searchParams.get("hora") || "", dias = u.searchParams.get("dias") || "0123456", ate = u.searchParams.get("ate") || "";
  if (!/^(0[5-9]|1\d|2[0-2]):[0-5]\d$/.test(hora) || !/^[0-6]{1,7}$/.test(dias) || !/^20\d{6}$/.test(ate)) return resposta({ erro: "Pedido inválido." }, 400);
  const lista = [...new Set(dias)].map(Number);
  const sigla = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  // Primeiro dia: amanhã ou o próximo dia escolhido (horário de Brasília, UTC-3).
  const d = new Date(Date.now() - 3 * 3600000);
  do d.setUTCDate(d.getUTCDate() + 1); while (!lista.includes(d.getUTCDay()));
  const dia = d.toISOString().slice(0, 10).replaceAll("-", ""), h = hora.replace(":", "");
  const fim = new Date(Date.UTC(2000, 0, 1, +hora.slice(0, 2), +hora.slice(3) + 15)).toISOString().slice(11, 16).replace(":", "");
  const agora = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dr. Pablo Andrade//Lembrete//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    "UID:exercicio@pablopaciente.com.br", `DTSTAMP:${agora}`, `DTSTART:${dia}T${h}00`, `DTEND:${dia}T${fim}00`,
    `RRULE:FREQ=WEEKLY;BYDAY=${lista.map((x) => sigla[x]).join(",")};UNTIL=${ate}T235900`,
    "SUMMARY:Hora do seu exercício", `DESCRIPTION:Sua rotina está aqui: ${SITE}p`, `URL:${SITE}p`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Hora do seu exercício", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  return new Response(ics, { headers: { ...CORS, "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="exercicio.ics"', "Cache-Control": "no-store" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET") return calendario(new URL(req.url));
  if (req.method !== "POST") return resposta({ erro: "Método não permitido." }, 405);
  let corpo: any;
  try { corpo = await req.json(); } catch { return resposta({ erro: "Pedido inválido." }, 400); }
  try {
    if (corpo?.acao === "enviar") {
      const c = await cofre();
      const dado = req.headers.get("x-lembretes") || "";
      if (!c.lembretes_segredo || dado.length !== c.lembretes_segredo.length || dado !== c.lembretes_segredo) return resposta({ erro: "Não autorizado." }, 401);
      const lista = (await rpc("lembretes_pegar", { p_limite: 200 })) as (Aparelho & { id: string; adiado: boolean })[];
      const mortos: string[] = [], repetir: string[] = [], codigos: Record<string, number> = {};
      const dia = Math.floor(Date.now() / 86400000);
      for (let i = 0; i < lista.length; i += 20) {
        await Promise.all(lista.slice(i, i + 20).map(async (a) => {
          const [t, x] = a.adiado ? ["Agora vai?", "Você pediu para eu te chamar de novo. Vem comigo."] : FRASES[dia % FRASES.length];
          let s = 0;
          try { s = await mandar(a, { t, c: x, adiar: !a.adiado }, c); } catch { /* rede: tenta de novo */ }
          codigos[s] = (codigos[s] || 0) + 1;
          if (s === 404 || s === 410) mortos.push(a.id);
          else if (s === 0 || s === 429 || s >= 500) repetir.push(a.id);
        }));
      }
      if (mortos.length || repetir.length) await rpc("lembretes_resultado", { p_mortos: mortos, p_repetir: repetir });
      return resposta({ avisados: lista.length, codigos });
    }
    const endpoint = corpo?.endpoint;
    if (typeof endpoint !== "string" || endpoint.length < 30 || endpoint.length > 1000) return resposta({ erro: "Pedido inválido." }, 400);
    if (corpo.acao === "adiar") {
      await rpc("lembrete_aparelho", { p_endpoint: endpoint, p_acao: "adiar" });
      return resposta({ ok: true });
    }
    if (corpo.acao === "confirmar") {
      const [a] = await rpc("lembrete_aparelho", { p_endpoint: endpoint, p_acao: "confirmar" });
      if (!a) return resposta({ ok: false });
      const s = await mandar(a, { t: "Combinado!", c: `Vou te chamar por aqui às ${a.hora}. Pablo.` }, await cofre());
      return resposta({ ok: s >= 200 && s < 300, codigo: s });
    }
    return resposta({ erro: "Pedido inválido." }, 400);
  } catch (e) {
    console.error(String((e as Error)?.message || e));
    return resposta({ erro: "Não foi possível agora." }, 500);
  }
});
