#!/bin/bash
# junta motor, personagem e texturas num arquivo só
cd "$(dirname "$0")" && npx esbuild entrada.js --bundle --minify --loader:.bin=binary --loader:.png=dataurl --loader:.jpg=dataurl --outfile=bundle.js
