#!/bin/bash
# montar.sh <pasta> <saida.jpg> <colunas> q1 q2 ...
p="$1"; o="$2"; c="$3"; shift 3
args=(); for q in "$@"; do args+=(-i "$p/q$(printf %04d $q).jpg"); done
n=$#; r=$(( (n + c - 1) / c ))
ffmpeg -y -loglevel error "${args[@]}" -filter_complex "xstack=inputs=$n:grid=${c}x${r}:fill=gray,scale=1900:-1" -q:v 3 "$o"
