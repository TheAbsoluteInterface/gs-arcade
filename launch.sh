#!/bin/bash
cd -- "$(dirname -- "$0")" || exit 1
python3 sync.py || echo 'Using the previous Steam snapshot.' >&2
if curl -fsS --max-time 2 http://127.0.0.1:8173/editor.json 2>/dev/null | grep -qx true; then
  exec xdg-open http://127.0.0.1:8173/
fi
exec python3 serve.py --open
