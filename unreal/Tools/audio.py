"""Extract the original game's audio cues using python-soundfile."""
import json
from pathlib import Path
import soundfile as sf
root = Path(__file__).resolve().parents[2]
out = root/'unreal/Intermediate/Rooms/Audio'
out.mkdir(exist_ok=True, parents=True)
data, rate = sf.read(root/'src/airship.ogg')
for key, (at, duration) in json.loads((root/'src/clips.json').read_text()).items():
    sf.write(out/(key+'.wav'), data[round(at*rate):round((at+duration)*rate)], rate, subtype='PCM_16')
