import base64
import json
import sys

if len(sys.argv) != 3:
    sys.exit("usage: python make_video_pack.py input.webm NeedyOverdoseBG-name.pack")

with open(sys.argv[1], "rb") as f:
    data = base64.b64encode(f.read()).decode()

with open(sys.argv[2], "w") as f:
    json.dump({"video": data}, f)
