#!/bin/bash
# 下载卡图（裁切版）到 art/<passcode>.jpg 并缩到 240px。art/ 不入库（卡图版权属于 Konami，仅本地自用）
cd "$(dirname "$0")/.."
python3 -c "import json;print('\n'.join(map(str,json.load(open('tools/cache/pids.json')))))" > tools/cache/pids.txt
fetch() {
  id=$1; out="art/$id.jpg"
  [ -s "$out" ] && return
  curl -s -m 30 -A ygo-5ds-speed-duel -o "/tmp/ygoart_$id.jpg" "https://images.ygoprodeck.com/images/cards_cropped/$id.jpg" && \
  sips -Z 240 -s formatOptions 72 "/tmp/ygoart_$id.jpg" --out "$out" >/dev/null 2>&1; rm -f "/tmp/ygoart_$id.jpg"
  sleep 0.3
}
export -f fetch
xargs -P 6 -I{} bash -c 'fetch {}' < tools/cache/pids.txt
echo "done $(ls art | wc -l)"
