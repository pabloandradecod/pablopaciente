# Animações 3D dos exercícios

Personagem humano 3D (three.js), com o uniforme da clínica, guiado pelas mesmas poses 2D do catálogo de `scripts/desenhos` (início e fim de cada exercício).
O movimento é interpolado (ângulo por segmento, com cinemática inversa nas mãos e pés apoiados) e gravado como laço MP4.

## Gerar

```bash
cd scripts/animacoes3d && npm install
python3 exportar.py                      # poses.json a partir de ../desenhos/catalogo.py
./construir.sh                           # junta motor, personagem e texturas em bundle.js
node render.cjs saida todos tudo 1600 1200   # ou: node render.cjs saida agachamento,ponte-unilateral tudo 1600 1200
node render.cjs teste agachamento        # só 3 quadros (início, meio, fim) para conferir
node saltos.cjs 0 1                      # procura pulos entre quadros em todos os exercícios
```

Dá para dividir a lista em 4 processos ao mesmo tempo (uns 25 minutos para os 80).

Cada exercício gera `saida/3d-<slug>.mp4` (laço de ~3,8 s, 1280×960) e `3d-<slug>-1.webp` / `-2.webp` (início e fim).

## Arquivos

- `motor3d.js`: interpolação das poses, objetos (tapete, cadeira, parede), luz de estúdio e câmera.
- `personagem.js`: corpo, roupa e esqueleto. Coluna em curva, apoio de mãos e pés no chão, joelho que só dobra para a frente e ajustes por exercício (`especial`, `figura4`, `bloco`, `encosto`).
- `modelo/`: corpo já pronto. Só refaça com `preparar_modelo.py` se quiser mudar o físico ou o uniforme.

**Crédito e licença:** corpo, esqueleto, pele, olhos e cabelo vêm dos recursos do projeto MakeHuman, publicados em CC0 1.0 (domínio público, uso comercial livre). O uniforme é próprio.

## Instalar no site

- O MP4 vai para `public/videos-exercicios/3d-<slug>.mp4`.
- Os pôsteres substituem `public/fotos-exercicios/desenho-<slug>-1.webp` e `-2.webp` (os caminhos que já estão no banco).
- O site (`MidiaExercicio.jsx`, `animacao3d`) toca o MP4 quando a primeira foto é `desenho-<slug>-1.webp`; sem o vídeo, mostra a capa.
- Não é vídeo do Dr. Pablo: o painel e a IA chamam de "animação 3D".

## Fotos posturais de demonstração

`python3 fotos_posturais.py && node foto.cjs teste` gera duas fotos do personagem em pé (frente e perfil) e
`teste/marcos.json` com os pontos anatômicos exatos, para testar a análise postural sem foto de paciente.

## Complemento: os 23 exercícios que faltavam (dez/2026)

As poses ficam em `scripts/desenhos/complemento.py`. O campo `x` da pose traz os extras: `ar` (respiração), `boca`, `bacia`, `giroT`,
`cai` (joelhos para o lado), `maoN`/`maoF` (mão presa ao corpo ou a outra pessoa) e `pernaN`/`pernaF`. No exercício: `tempo` (ritmo),
`foco` (câmera de perto), `ciclo` (caminhada) e `cuid` (cuidador em cena, de uniforme claro).
Quem liga a animação ao exercício é `src/lib/animacoes.js`; as fotos originais seguem intactas no cadastro.
Conferência: `node scripts/auditar-animacoes.mjs exercicios.json` (falha se algum exercício ficar sem movimento ou sem arquivo).

## Aparência, ritmo e sinais (dezembro de 2026)

- **Cenário:** fundo na cor do papel do portal (`#F6F7F3`), chão em elipse verde-clara e sombra de contato sob os apoios. O quadro do vídeo no site (`MidiaExercicio.jsx`) usa a mesma cor de fundo: se mudar uma, mude a outra.
- **Ritmo** (`render.cjs`): curva de mínimo solavanco; ida 1,6 s e volta 1,9 s. Três ritmos, escolhidos pelo nome do exercício nas listas `SEGURA` (para 2,2 s no fim) e `VAIVEM` (contínuo); o resto é repetição. `tempo=[parado, ida, fim, volta]` no catálogo vale mais que a lista.
- **Respiração de fundo:** o boneco respira de leve o tempo todo (extra `ar`), então cada quadro é único e o render completo leva cerca de 1h30 em 4 processos.
- **Seta de sentido:** laranja, com trilho, no lugar do rastro de pontos. `seta=[junta]` escolhe a junta seguida; `semSeta` desliga.
- **Exercícios de respiração:** balão sobre o abdome e rótulo "Puxe o ar / Solte o ar". As capas saem sem o rótulo.
- **Plano fechado:** `foco=[dx, dy, altura]`, relativo à cabeça, para movimentos pequenos (pescoço, pé, pelve).
- **Conferir:** `node render.cjs <pasta> <slugs> fases 800 600` gera 7 quadros por exercício. `RETOMA=1` pula quem já tem MP4 na pasta de saída.
