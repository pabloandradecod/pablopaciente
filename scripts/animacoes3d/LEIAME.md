# Animações 3D dos exercícios

Manequim 3D (three.js) guiado pelas mesmas poses 2D do catálogo de `scripts/desenhos` (início e fim de cada exercício).
O movimento é interpolado (ângulo por segmento, com cinemática inversa nas mãos e pés apoiados) e gravado como laço MP4.

## Gerar

```bash
cd scripts/animacoes3d && npm install
python3 exportar.py                      # poses.json a partir de ../desenhos/catalogo.py
npx esbuild entrada.js --bundle --minify --outfile=bundle.js
node render.cjs saida todos tudo         # ou: node render.cjs saida agachamento,ponte-unilateral tudo
node render.cjs teste agachamento        # só 3 quadros (início, meio, fim) para conferir
```

Cada exercício gera `saida/3d-<slug>.mp4` (laço de ~3,8 s, 960×720) e `3d-<slug>-1.webp` / `-2.webp` (início e fim).

## Instalar no site

- O MP4 vai para `public/videos-exercicios/3d-<slug>.mp4`.
- Os pôsteres substituem `public/fotos-exercicios/desenho-<slug>-1.webp` e `-2.webp` (os caminhos que já estão no banco).
- O site (`MidiaExercicio.jsx`, `animacao3d`) toca o MP4 quando a primeira foto é `desenho-<slug>-1.webp`; sem o vídeo, mostra a capa.
- Não é vídeo do Dr. Pablo: o painel e a IA chamam de "animação 3D".

## Fotos posturais de demonstração

`python3 fotos_posturais.py && node foto.cjs teste` gera duas fotos do manequim em pé (frente e perfil) e
`teste/marcos.json` com os pontos anatômicos exatos, para testar a análise postural sem foto de paciente.
