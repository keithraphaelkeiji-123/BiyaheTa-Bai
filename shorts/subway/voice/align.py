# Captions pinned to Adam's measured pauses (silencedetect -38 dB, d=0.12): [start, end, phrase].
# Words inside a phrase share its window by syllable count; each word shows 2 frames (0.075 s) early.
import json, re, sys

SCRIPT = "/home/user/BiyaheTa-Bai/shorts/scripts/65_The_Subway_Hidden_Under_Broadway.txt"
P = [
(0.05, 3.869, "Alfred Ely Beach dug a subway under Broadway in secret."),
(4.417, 5.394, "Sounds like a joke."),
(5.829, 6.341, "It isn't."),
(6.722, 8.825, "You see,"),
(9.046, 11.625, "in 1868, Beach pitched a subway that ran on air."),
(12.202, 13.901, "Boss Tweed blocked his charter."),
(14.383, 15.967, "So Beach found a loophole."),
(16.455, 19.532, "He asked to build a pneumatic mail tube under the street."),
(20.031, 21.517, "Lawmakers gave the green light."),
(21.985, 23.610, "But the mail was never the point."),
(24.057, 26.249, "Beach built a passenger car instead."),
(26.728, 29.175, "Air from a giant fan pushed it along."),
(29.646, 30.452, "Flip the fan,"),
(30.692, 31.949, "and it pulled the car back."),
(32.546, 33.984, "The tunnel ran one block,"),
(34.247, 36.831, "under a rented storefront across from City Hall."),
(37.334, 39.974, "Its station had a fountain and a grand piano."),
(40.462, 42.921, "On February 26, 1870,"),
(43.192, 44.603, "he invited guests down."),
(45.082, 46.937, "They braced for a hard blast."),
(47.428, 48.645, "They got a faint breeze."),
(49.258, 52.360, "Then the money dried up in the 1873 crash."),
(52.790, 53.816, "The tunnel was sealed,"),
(54.054, 55.251, "and everyone forgot it."),
(55.809, 57.336, "Until 1912."),
(57.780, 59.338, "Subway workers broke into it."),
(59.783, 60.996, "The car was still there,"),
(61.144, 62.394, "largely undamaged."),
(62.767, 63.885, "And so was the piano."),
]

def syl(tok):
    if re.search(r"\d", tok):
        return min(4, len(re.sub(r"\D", "", tok)))
    w = re.sub(r"[^a-z]", "", tok.lower())
    if not w:
        return 1
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and not w.endswith(("le", "ee")) and n > 1:
        n -= 1
    return max(1, n)

words = open(SCRIPT).read().split("\n", 1)[1].split()
phrase_words = [w for _, _, t in P for w in t.split()]
assert phrase_words == words, "phrase table and script differ"

out = []
for s, e, text in P:
    ws = text.split()
    sy = [syl(w) for w in ws]
    tot, acc = sum(sy), 0
    for w, n in zip(ws, sy):
        a = s + (e - s) * acc / tot
        acc += n
        b = s + (e - s) * acc / tot
        out.append({"t": w, "a": round(max(0.0, a - 0.075), 3), "b": round(b, 3)})

json.dump(out, open("/home/user/BiyaheTa-Bai/shorts/subway/voice/captions.json", "w"), indent=0)
print(len(out), "words; first", out[0], "; last", out[-1])
