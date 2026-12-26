WHIPS = [150, 248, 340, 425, 600, 712, 815, 905, 1010, 1100, 1230, 1390, 1470, 1640]
for f in WHIPS: fx(G.whoosh(0.3, r, 0.4, 400, 3200), f / FPS - 0.12, 0.0, 0.6)
cues.append("| sfx | whip whooshes | " + ", ".join(f"{f / FPS:.2f}" for f in WHIPS) + " s |")
def flaps(t0, t1, every=0.4, g=0.3, p=0.0):
    t = t0
    while t < t1: fx(G.whoosh(0.18, r, 0.3, 300, 1400), t, p, g); t += every
def bang():
    n = ns(0.6); tt = np.arange(n) / SR
    return hp(colored(n, r, 0.1), 300) * np.exp(-tt / 0.04) * 1.2 + lp(colored(n, r, -0.6), 300) * np.exp(-tt / 0.2) * 0.8
# hook: air rushing, wing beats, a village below
bed(G.breeze(5.0, r, 0.9, gust=0.6, bright=1800), 0.0, 5.0, 0.5, name="air rush"); flaps(0.2, 5.0, 0.42, 0.35)
bed(G.breeze(3.4, r, 0.5) + G.bird_chirps(3.4, r, 0.4), 5.0, 8.3, 0.4, name="village"); fx(G.whoosh(0.4, r, 0.5, 300, 1200), 5.6, 0.0, 0.5, name="landing")
murmur(5.4, 8.2, 0.12, 4)
# autumn: wind, leaves, a flock flapping away
bed(G.breeze(5.7, r, 0.7, gust=0.5), 8.3, 14.0, 0.45, name="autumn wind"); flaps(8.4, 10.3, 0.25, 0.18, 0.3)
# Aristotle: a quill scratching
for k in range(10): fx(paper(0.25), 14.3 + 0.55 * k, -0.2, 0.25)
# night stream: crickets, water, the net coming up dripping
bed(G.crickets(7.2, r, 0.5) if hasattr(G, "crickets") else lp(colored(ns(7.2), r, -1.0), 500), 20.0, 27.2, 0.35, name="night crickets")
fx(G.splash_big(r) * 0.4, 20.5, 0.2, 0.5, name="net out of the water"); bed(G.bubbles(2.8, r) if hasattr(G, "bubbles") else lp(colored(ns(2.8), r, -1.0), 900), 20.6, 23.4, 0.3, name="drips")
flaps(24.2, 27.0, 0.3, 0.12, -0.3)
# the shot and the fall
bed(G.breeze(3.0, r, 0.5) + G.bird_chirps(3.0, r, 0.3), 27.2, 30.2, 0.35); flaps(27.3, T_SHOT, 0.42, 0.25)
fx(bang(), T_SHOT, -0.2, 1.0, name="musket shot"); fx(thud(), T_SHOT + 0.95, 0.0, 0.7, name="stork lands in the grass")
murmur(30.3, 33.6, 0.18, 6, )
# Africa: warm wind, the spear whistles up
bed(G.breeze(3.0, r, 0.6, bright=900), 33.7, 36.7, 0.45, name="savanna wind"); fx(G.whoosh(0.6, r, 0.7, 600, 4000), 34.1, -0.3, 0.7, name="spear")
# over the sea: waves, gulls, wing beats, the landing
bed(G.water_bed(4.5, r) if hasattr(G, "water_bed") else lp(colored(ns(4.5), r, -1.0), 700), 36.7, 41.2, 0.5, name="sea"); flaps(36.8, 39.6, 0.4, 0.3)
fx(G.whoosh(0.4, r, 0.5, 300, 1200), 39.6, 0.0, 0.5)
# the study: room tone, a magnifier clink, the scale clank, books thudding
bed(lp(colored(ns(7.7), r, -1.2), 300) * 0.4, 41.2, 48.9, 0.3, name="study tone")
fx(G.clink(r) if hasattr(G, "clink") else ding(), T_BEAT, 0.0, 0.6, name="scale clank")
for k in range(5): fx(thud() * 0.5, T_BEAT + 0.5 + 0.13 * k, 0.3 * (-1) ** k, 0.45)
# museum: quiet chatter and footsteps; the stork's wings at the window
murmur(49.0, 61.6, 0.08, 4)
t = 49.2
while t < 51.6: fx(G.stroll_step(r, 0.5), t, -0.2, 0.25); t += 0.38
flaps(56.0, 56.7, 0.25, 0.3, 0.3); flaps(60.2, 61.4, 0.2, 0.35, 0.3)
bed(G.bird_chirps(5.0, r, 0.2), 56.0, 61.6, 0.25)

