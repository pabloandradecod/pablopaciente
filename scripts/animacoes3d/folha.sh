#!/bin/bash
# folha.sh saida.png slug1 slug2 ... (início e fim lado a lado, um por linha)
out=$1; shift; args=(); f=""; i=0
for s in "$@"; do args+=(-i teste/$s-0.png -i teste/$s-1.png); f+="[$((2*i))][$((2*i+1))]hstack[l$i];"; i=$((i+1)); done
v=""; for ((k=0;k<i;k++)); do v+="[l$k]"; done
ffmpeg -loglevel error -y "${args[@]}" -filter_complex "${f}${v}vstack=inputs=$i,scale=1100:-1" $out
