// Recado do Dr. Pablo: o mesmo para todos os pacientes, troca sozinho a cada semana.
// Se o Dr. Pablo escrever um recado no painel, ele aparece no lugar da frase automática.
// Sem promessa de cura ou de resultado.

export const RECADOS = [
  'Pouco todo dia vale mais do que muito de vez em quando. Faça a sua parte hoje.',
  'Seu corpo gosta de movimento. Cinco minutos já contam.',
  'Não precisa ser perfeito. Precisa ser feito.',
  'Respeite o seu ritmo. Constância é o que faz diferença.',
  'Levante a cada hora, beba água e lembre dos seus exercícios.',
  'Dia corrido? Faça só o primeiro exercício. Começar é a parte mais difícil.',
  'Dor não é sinal para ficar parado de vez. Movimento leve e bem feito ajuda.',
  'Durma bem esta semana. O sono também faz parte do tratamento.',
  'Cuidar da coluna é um hábito, não um evento. Siga firme.',
  'Se a dor subir, não desanime: me chame e a gente ajusta.',
  'Postura boa é a próxima. Mude de posição ao longo do dia.',
  'Faça os exercícios devagar e com atenção. Qualidade antes de quantidade.',
  'Caminhar também é remédio para as costas. Que tal 15 minutos hoje?',
  'Respire fundo três vezes antes de começar. Corpo calmo se move melhor.',
  'Você já fez muito até aqui. Continue.',
  'Celular na altura dos olhos: o pescoço agradece.',
  'Ao pegar peso do chão, dobre os joelhos e traga o objeto perto do corpo.',
  'Cada dia marcado na sua rotina é um passo dado. Marque o de hoje.',
  'Seu progresso não precisa ser rápido. Precisa ser contínuo.',
  'Estresse pesa nas costas também. Reserve um tempo para você.',
  'Alongar no fim do dia ajuda a soltar o que o dia apertou.',
  'Se esqueceu ontem, tudo bem. Hoje é um novo dia para retomar.',
  'Escute o seu corpo: desconforto leve é normal, dor forte é sinal para parar.',
  'Movimento é o melhor lubrificante das articulações. Mexa-se hoje.',
  'Ajuste a cadeira: pés no chão e costas apoiadas.',
  'Um hábito pequeno repetido vira resultado com o tempo.',
  'Hoje é dia de cuidar de você. Seus exercícios levam poucos minutos.',
  'Beba água ao longo do dia. Seus discos e músculos também precisam.',
  'Fique de olho na sua dor desta semana e me conte no próximo check-in.',
  'Ninguém melhora pelo outro. Seu esforço é seu.',
  'Ficou muito tempo sentado? Levante, ande um pouco e volte.',
  'Quem cuida da coluna hoje agradece amanhã.',
  'Faça a rotina no mesmo horário todo dia. Fica mais fácil lembrar.',
  'Pequenas pausas durante o trabalho fazem uma grande diferença.',
  'Sua evolução é registrada aqui. Veja na aba Evolução como você está indo.',
  'Seja paciente com o seu corpo. Ele está se adaptando.',
  'Dirigir muito? Ajuste o banco e faça pausas nas viagens longas.',
  'Exercício bem feito vale mais do que exercício feito rápido.',
  'Esta semana, tente não pular nenhum dia da rotina. Você consegue.',
  'Força nas pernas e no abdômen protege a coluna.',
  'Dor no fim de semana? Lembre da rotina de crise na aba Ajuda.',
  'O travesseiro certo mantém o pescoço alinhado com a coluna.',
  'Você não está sozinho. Qualquer dúvida, me chame no WhatsApp.',
  'Comemore cada dia em que fez sua parte.',
  'Mexer o corpo melhora o humor. Aproveite os seus exercícios.',
  'Evite ficar muito tempo na mesma posição, seja sentado ou em pé.',
  'O mais importante é não parar. Mesmo nos dias difíceis, faça um pouco.',
  'Sono, água, movimento e paciência. Essa é a receita da semana.',
  'Sua coluna foi feita para se mover. Dê movimento a ela hoje.',
  'Retomar é sempre possível. Se parou, volte hoje.',
  'Obrigado por confiar no meu trabalho. Vamos juntos.',
  'Fim de ano chegando: mantenha a rotina mesmo nas festas.'
]

// Número da semana do ano (ISO), para trocar o recado toda segunda-feira.
function semanaDoAno(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const dia = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - dia)
  const inicio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return Math.ceil(((t - inicio) / 86400000 + 1) / 7)
}

export function recadoAutomatico(d = new Date()) {
  return RECADOS[(semanaDoAno(d) - 1) % RECADOS.length]
}

// O recado escrito no painel vale só na semana em que foi salvo; depois volta ao automático.
export function recadoDaSemana(manual, d = new Date()) {
  if (manual?.texto && manual.atualizado_em) {
    const salvo = new Date(manual.atualizado_em)
    if (semanaDoAno(salvo) === semanaDoAno(d) && salvo.getFullYear() === d.getFullYear()) return manual.texto
  }
  return recadoAutomatico(d)
}
