// "Entenda seu corpo": leituras de 1 minuto. Linguagem simples, sem promessa de resultado e sem diagnóstico.
// "para": palavras da queixa principal ou do que piora; a leitura que combina com o caso aparece primeiro.
export const LICOES = [
  {
    id: 'dor-alarme', titulo: 'Dor forte nem sempre é lesão grave', icone: 'alerta', tom: 'escuro', para: ['travada', 'lombar'],
    partes: [
      'A dor é um alarme. Ele existe para proteger você, e às vezes dispara alto mesmo quando o problema é pequeno.',
      'Noite mal dormida, preocupação e muito tempo parado deixam esse alarme mais sensível. Por isso a mesma coluna pode doer muito num dia e pouco no outro.',
      'Entender isso não é dizer que a dor é da sua cabeça. Ela é real. Só quer dizer que existe mais de um jeito de baixar o volume.'
    ],
    pratica: ['Repare em como você dormiu nos dias em que a dor aumenta. Depois de um tempo, dá para ver o que mexe com ela.', 'Na dúvida se é seguro se mover, me pergunte.'],
    fonte: 'Série sobre dor lombar, revista The Lancet, 2018'
  },
  {
    id: 'exame', titulo: 'O que o exame mostra e o que ele não mostra', icone: 'documento', tom: 'claro', para: ['lombar', 'pescoço', 'perna'],
    partes: [
      'Desgaste de disco aparece no exame de muita gente que não sente nada. Aos 20 anos, em cerca de 4 a cada 10 pessoas sem dor. Aos 80, em quase todas.',
      'É parecido com cabelo branco: conta o tempo que passou, não conta sozinho se dói.',
      'Por isso o laudo é só uma parte da história. A outra parte é o que você sente, como se move e o que consegue fazer.'
    ],
    pratica: ['Traga seus exames na consulta. A gente olha junto, com calma.', 'Se uma palavra do laudo assustou você, me pergunte antes de procurar na internet.'],
    fonte: 'Brinjikji e colaboradores, American Journal of Neuroradiology, 2015'
  },
  {
    id: 'caminhar', titulo: 'Caminhar também cuida da coluna', icone: 'evolucao', tom: 'amarelo', para: ['caminhar', 'lombar', 'sedentário'],
    partes: [
      'Um estudo acompanhou 701 pessoas que tinham acabado de sair de uma crise de dor lombar. Metade recebeu orientação e um plano de caminhada, aumentando aos poucos.',
      'Quem caminhou ficou mais tempo sem outra crise que atrapalhasse a rotina: metade do grupo passou de 208 dias. No outro grupo, foram 112.',
      'Não precisa ser rápido nem longo. Precisa caber na sua semana.'
    ],
    pratica: ['Comece com 10 minutos, em terreno plano, 3 vezes na semana.', 'Se ficou bem, some alguns minutos na semana seguinte.', 'Se a dor subir e não baixar até o dia seguinte, volte um passo e me conte.'],
    fonte: 'Estudo WalkBack, revista The Lancet, 2024'
  },
  {
    id: 'crise', titulo: 'Travou. E agora?', icone: 'sirene', tom: 'escuro', para: ['travada', 'levantar'],
    partes: [
      'Travar assusta. Mas a maioria das crises vai melhorando nos primeiros dias, mesmo quando o começo é muito ruim.',
      'Ficar deitado o dia todo costuma atrasar. O melhor é alternar: descansa um pouco, levanta, anda pela casa, muda de posição.',
      'Aqui na aba Ajuda tem a sua rotina para dias de crise, com movimentos leves.'
    ],
    pratica: ['Mude de posição a cada 20 ou 30 minutos.', 'Calor na região pode aliviar. Proteja a pele e não durma com a bolsa quente.', 'Dormência entre as pernas, perda de força ou dificuldade para urinar: pronto-socorro na hora.'],
    fonte: 'Série sobre dor lombar, revista The Lancet, 2018'
  },
  {
    id: 'postura', titulo: 'A melhor postura é a próxima', icone: 'usuario', tom: 'claro', para: ['sentado', 'pescoço', 'ombros', 'dirigir', 'meio das costas'],
    partes: [
      'Não existe uma postura perfeita para ficar o dia inteiro. O corpo reclama é de ficar parado na mesma.',
      'Sentar reto feito soldado por 4 horas cansa tanto quanto sentar largado por 4 horas.',
      'A saída é simples: mudar. Encosta, desencosta, levanta, anda até a janela, volta.'
    ],
    pratica: ['Coloque um lembrete no celular a cada 40 minutos.', 'Atenda ligações em pé.', 'Na estrada, pare para esticar as pernas nas viagens longas.'],
    fonte: 'Slater e colaboradores, Journal of Orthopaedic & Sports Physical Therapy, 2019'
  },
  {
    id: 'sono', titulo: 'Dormir bem faz parte do tratamento', icone: 'lua', tom: 'escuro', para: ['acordar', 'fim do dia', 'pescoço'],
    partes: [
      'Depois de uma noite ruim, o corpo sente mais dor no dia seguinte. E com dor, fica mais difícil dormir. É um círculo.',
      'Dá para começar a desfazer por qualquer lado. Às vezes, arrumar o sono é o mais fácil.',
      'A melhor posição é a que deixa você confortável. De lado, um travesseiro entre os joelhos costuma ajudar.'
    ],
    pratica: ['Durma e acorde em horários parecidos, até no fim de semana.', 'Deixe o celular longe da cama na última meia hora.', 'Acordou travado? Mexa as pernas e gire devagar antes de levantar.'],
    fonte: 'Finan e colaboradores, The Journal of Pain, 2013'
  },
  {
    id: 'peso', titulo: 'Sua coluna não é de vidro', icone: 'haltere', tom: 'amarelo', para: ['peso', 'abaixar', 'quadril'],
    partes: [
      'A coluna foi feita para dobrar, girar e carregar. Com treino, ela aguenta mais, igual a qualquer outra parte do corpo.',
      'O que costuma dar problema é o salto: ficar meses sem fazer força e, num sábado, carregar a mudança inteira.',
      'Por isso os exercícios sobem aos poucos. É assim que o corpo se acostuma.'
    ],
    pratica: ['Traga o peso para perto do corpo.', 'Divida em duas viagens sem vergonha nenhuma.', 'Volte às tarefas pesadas por etapas.'],
    fonte: 'Saraceni e colaboradores, Journal of Orthopaedic & Sports Physical Therapy, 2020, e diretriz da OMS, 2023'
  },
  {
    id: 'perna', titulo: 'Quando a dor desce para a perna', icone: 'coluna', tom: 'claro', para: ['perna', 'glúteo'],
    partes: [
      'Quando um nervo fica irritado na região lombar, a dor pode aparecer no glúteo, na coxa ou no pé. O lugar que dói não é sempre o lugar que precisa de cuidado.',
      'Um bom sinal, em muitos casos, é a dor ir subindo da perna de volta para as costas, mesmo que as costas doam um pouco mais por um tempo.',
      'Repare até onde ela está descendo e me conte na consulta. Essa informação me ajuda muito.'
    ],
    pratica: ['Observe qual posição faz a dor subir e qual faz descer.', 'Se um exercício faz a dor descer mais, pare e me avise.', 'Se perder força no pé ou na perna, procure atendimento na hora.'],
    fonte: 'Jensen e colaboradores, BMJ, 2019, e May e Aina, Manual Therapy, 2012'
  },
  {
    id: 'constancia', titulo: 'Pouco e sempre ganha de muito e raro', icone: 'check', tom: 'escuro', para: ['frequência'],
    partes: [
      'O melhor exercício é o que cabe na sua vida. Cinco minutos feitos valem mais do que uma hora que nunca acontece.',
      'Falhou um dia? Não precisa compensar. É só voltar amanhã.',
      'Amarre o exercício em algo que você já faz: depois do café, antes do banho, na hora da novela.'
    ],
    pratica: ['Escolha agora o horário e o lugar.', 'Dia corrido: faça só o primeiro exercício da lista.'],
    fonte: 'Lang e colaboradores, Archives of Physiotherapy, 2022, sobre a prática de exercícios em casa'
  },
  {
    id: 'cabeca', titulo: 'Preocupação também pesa nas costas', icone: 'coracao', tom: 'amarelo', para: ['ombros', 'tensão', 'pescoço'],
    partes: [
      'Semana difícil no trabalho, briga em casa, conta atrasada. O corpo guarda isso em forma de tensão, e a dor pode aumentar.',
      'Isso não é frescura. É o corpo funcionando como sempre funcionou.',
      'Cuidar de você inclui descansar, conversar com alguém e pedir ajuda quando pesar demais.'
    ],
    pratica: ['Respire soltando o ar bem devagar, umas 6 vezes, antes de começar a rotina.', 'Se a tristeza ou a ansiedade não passam, procure um psicólogo ou médico. Se precisar conversar agora, o CVV atende de graça no 188.'],
    fonte: 'Série sobre dor lombar, revista The Lancet, 2018'
  }
]

const semAcento = (t) => String(t).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
// Primeiro as que combinam com a ficha do paciente; entre elas, a ordem do dia vai rodando.
export function licoesPara(itens = [], lidas = []) {
  const ficha = semAcento(JSON.stringify(itens.map((i) => i.valor)))
  const pontos = (l) => l.para.reduce((s, p) => s + (ficha.includes(semAcento(p)) ? 1 : 0), 0) - (lidas.includes(l.id) ? 100 : 0)
  return LICOES.map((l, i) => ({ ...l, i, pontos: pontos(l), lida: lidas.includes(l.id) })).sort((a, b) => b.pontos - a.pontos || a.i - b.i)
}
