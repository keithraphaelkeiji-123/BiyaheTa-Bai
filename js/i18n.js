/* COLOR PANIC: Filipino (fil) and Cebuano (ceb) translations.
   Every row is [English, Filipino, Cebuano]. Text is matched by its exact English wording (see CP.t in config.js);
   anything not listed stays English. Common gaming words players already use in English (XP, level, boss,
   streak, power-up, combo) are kept on purpose. The translations were written without a native-speaker review:
   ask a Filipino and a Cebuano speaker to read them before release (see README).
   CP.I18N.translate(element) also translates the fixed text already in the page (buttons, titles, labels). */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};

  const ROWS = [
    // ---- colours ----
    ['RED', 'PULA', 'PULA'], ['BLUE', 'ASUL', 'ASUL'], ['GREEN', 'BERDE', 'BERDE'], ['YELLOW', 'DILAW', 'DALAG'],
    ['PURPLE', 'LILA', 'LILA'], ['ORANGE', 'KAHEL', 'KAHIL'], ['PINK', 'ROSAS', 'ROSAS'], ['CYAN', 'SIYAN', 'SIYAN'],
    // ---- instructions ----
    ['TAP {c}', 'PINDUTIN ANG {c}', 'PINDUTA ANG {c}'],
    ['NOT {c}', 'HINDI {c}', 'DILI {c}'],
    ['BOTH {c}', 'DALAWANG {c}', 'DUHA KA {c}'],
    ['TAP THIS COLOR', 'PINDUTIN ANG KULAY NA ITO', 'PINDUTA KINI NGA KOLOR'],
    ['TAP ANY OTHER COLOR', 'IBANG KULAY ANG PINDUTIN', 'LAING KOLOR ANG PINDUTA'],
    ['TAP THE WORD, NOT THE INK', 'ANG SALITA, HINDI ANG TINTA', 'ANG PULONG, DILI ANG TINTA'],
    ['TAP 2 TILES', 'PINDUTIN ANG 2 TILE', 'PINDUTA ANG 2 KA TILE'],
    ['WAIT FOR IT...', 'ABANGAN...', 'HULATA...'],
    ['SWITCHED!', 'NAPALITAN!', 'NAILISAN!'],
    ['FOLLOW IT!', 'SUNDAN MO!', 'SUNDA KINI!'],
    ['REMEMBER THIS COLOR', 'TANDAAN ANG KULAY NA ITO', 'HINUMDUMI KINI NGA KOLOR'],
    ['TAP THE COLOR YOU SAW', 'PINDUTIN ANG KULAY NA NAKITA MO', 'PINDUTA ANG KOLOR NGA IMONG NAKITA'],
    ['READ THE WORD', 'BASAHIN ANG SALITA', 'BASAHA ANG PULONG'],
    // ---- rules ----
    ['TAP THE COLOR', 'PINDUTIN ANG KULAY', 'PINDUTA ANG KOLOR'], ['MATCH', 'PAREHAS', 'PAREHA'], ['REVERSE', 'BALIKTAD', 'BALI'],
    ['FAKE INK', 'PEKENG TINTA', 'PEKENG TINTA'], ['DOUBLE', 'DOBLE', 'DOBLE'], ['SWITCH', 'PALIT', 'ILIS'],
    ['MOVING', 'GUMAGALAW', 'NAGLIHOK'], ['MEMORY', 'ALAALA', 'MEMORYA'],
    ['Tap the tile with the named color.', 'Pindutin ang tile na may kulay na binanggit.', 'Pinduta ang tile nga adunay kolor nga gihisgotan.'],
    ['No words: tap the tile with the color shown.', 'Walang salita: pindutin ang tile na kapareho ng ipinakitang kulay.', 'Walay pulong: pinduta ang tile nga pareha sa gipakita nga kolor.'],
    ['Tap ANY tile EXCEPT the named color.', 'Pindutin ang KAHIT ANONG tile MALIBAN sa binanggit na kulay.', 'Pinduta ang BISAN UNSANG tile GAWAS sa gihisgotan nga kolor.'],
    ['Read the WORD, ignore the ink color.', 'Basahin ang SALITA, huwag pansinin ang kulay ng tinta.', 'Basaha ang PULONG, ayaw tagda ang kolor sa tinta.'],
    ['Two tiles match. Tap BOTH.', 'Dalawang tile ang tugma. Pindutin ang DALAWA.', 'Duha ka tile ang pareha. Pinduta ang DUHA.'],
    ['Watch out: the target changes mid-round!', 'Ingat: nagbabago ang target sa gitna ng round!', 'Pag-amping: mausab ang target sa tunga sa round!'],
    ['The tiles shuffle. Follow your color.', 'Nagbabalasa ang mga tile. Sundan ang kulay mo.', 'Nagbalhin-balhin ang mga tile. Sunda ang imong kolor.'],
    ['Remember the color. It will hide!', 'Tandaan ang kulay. Magtatago ito!', 'Hinumdumi ang kolor. Motago kini!'],
    ['Read the WORD, not the ink.', 'Basahin ang SALITA, hindi ang tinta.', 'Basaha ang PULONG, dili ang tinta.'],
    ['The tiles shuffle.', 'Nagbabalasa ang mga tile.', 'Nagbalhin-balhin ang mga tile.'],
    // ---- modes ----
    ['CLASSIC', 'KLASIK', 'KLASIK'], ['ENDLESS', 'WALANG KATAPUSAN', 'WAY KATAPUSAN'], ['60-SECOND RUSH', '60 SEGUNDONG RUSH', '60 KA SEGUNDO NGA RUSH'],
    ['MYSTERY', 'MISTERYO', 'MISTERYO'], ['CHALLENGE CODE', 'HAMON CODE', 'CODE SA HAGIT'], ['DAILY', 'ARAW-ARAW', 'ADLAW-ADLAW'],
    ['PRACTICE', 'PRAKTIS', 'PRAKTIS'], ['TUTORIAL', 'TUTORIAL', 'TUTORIAL'], ['DAILY CHALLENGE', 'HAMON NGAYONG ARAW', 'HAGIT KARONG ADLAWA'], ['CODE', 'CODE', 'CODE'],
    ['One mistake ends the run. New rules unlock as you score.', 'Isang mali, tapos ang laro. May bagong patakaran habang tumataas ang score.', 'Usa ka sayop, human ang dula. Adunay bag-ong lagda samtang mosaka ang score.'],
    ['3 lives, no limit. It keeps getting harder. +1 life every 30 correct.', '3 buhay, walang hangganan. Palakas nang palakas ang hirap. +1 buhay kada 30 tama.', '3 ka kinabuhi, walay utlanan. Nagkalisod kini. +1 kinabuhi matag 30 nga sakto.'],
    ['Score as much as you can in 60 seconds. A mistake costs 3 seconds.', 'Mag-score hangga\'t kaya sa loob ng 60 segundo. Ang mali ay bawas na 3 segundo.', 'Pag-score kutob sa imong mahimo sulod sa 60 segundos. Ang sayop mokuha og 3 segundos.'],
    ['Every round hides a surprise mix of rules. Revealed when it starts.', 'Bawat round ay may nakatagong halo ng patakaran. Ipapakita pagsimula.', 'Matag round adunay tinagong sagol sa mga lagda. Ipakita inig sugod.'],
    ['Same 25 challenges for you and a friend. Compare scores.', 'Parehong 25 hamon para sa iyo at sa kaibigan. Paghambingin ang score.', 'Parehas nga 25 ka hagit para nimo ug sa higala. Ikumpara ang score.'],
    ['Train one rule with extra time. Nothing is recorded.', 'Sanayin ang isang patakaran na may dagdag na oras. Walang naitatala.', 'Bansaya ang usa ka lagda nga adunay dugang oras. Walay matala.'],
    ['1 MISTAKE = OVER', '1 MALI = TAPOS', '1 SAYOP = HUMAN'], ['3 LIVES ♥♥♥', '3 BUHAY ♥♥♥', '3 KINABUHI ♥♥♥'], ['60 SECONDS', '60 SEGUNDO', '60 SEGUNDOS'],
    ['HIDDEN RULES', 'NAKATAGONG PATAKARAN', 'TINAGONG LAGDA'], ['VS A FRIEND', 'LABAN SA KAIBIGAN', 'BATOK SA HIGALA'], ['NO PRESSURE', 'WALANG PRESYON', 'WAY PRESYON'],
    ['PLAY on the menu starts CLASSIC. Pick another way to play:', 'Ang LARO sa menu ay KLASIK. Pumili ng ibang paraan ng paglalaro:', 'Ang DULA sa menu kay KLASIK. Pili og laing paagi sa pagdula:'],
    // ---- menu ----
    ['PLAY', 'LARO', 'DULA'], ['🕹️ MODES', '🕹️ MGA MODE', '🕹️ MGA MODE'], ['⚡ POWER-UPS', '⚡ POWER-UPS', '⚡ POWER-UPS'],
    ['CHALLENGES', 'MGA HAMON', 'MGA HAGIT'], ['STYLE', 'ESTILO', 'ESTILO'], ['BEST', 'PINAKAMATAAS', 'LABING TAAS'], ['LV', 'LV', 'LV'],
    ['New today', 'Bago ngayon', 'Bag-o karon'], ['Done ★', 'Tapos ★', 'Nahuman ★'], ['Best {n}', 'Pinakamataas {n}', 'Labing taas {n}'],
    ['Tap fast. Think faster.', 'Mabilis pumindot. Mas mabilis mag-isip.', 'Paspas mopindot. Mas paspas maghunahuna.'],
    ['Play {n} more games to unlock', 'Maglaro pa ng {n} beses para mabuksan', 'Pagdula pa og {n} ka higayon aron maablihan'],
    ['Play {n} more game to unlock', 'Maglaro pa ng {n} beses para mabuksan', 'Pagdula pa og {n} ka higayon aron maablihan'],
    ['Reach level {n} to unlock', 'Umabot sa level {n} para mabuksan', 'Abti ang level {n} aron maablihan'],
    ['NEW: {x}!', 'BAGO: {x}!', 'BAG-O: {x}!'], ['NEW FEATURES UNLOCKED!', 'MAY MGA BAGONG FEATURE!', 'ADUNAY BAG-ONG FEATURE!'],
    ['{n}/{m} unlocked', '{n}/{m} bukas', '{n}/{m} abli'], ['TROPHY ROOM', 'SILID NG TROPEO', 'KWARTO SA TROPEO'], ['MODES', 'MGA MODE', 'MGA MODE'],
    ['POWER-UPS', 'POWER-UPS', 'POWER-UPS'], ['WORLDS', 'MGA MUNDO', 'MGA KALIBUTAN'],
    // ---- game HUD / tips / banners ----
    ['STREAK', 'STREAK', 'STREAK'], ['GOAL', 'LAYUNIN', 'TUMONG'], ['NO TIMER', 'WALANG ORAS', 'WAY ORAS'], ['PRACTICE · {n} RIGHT', 'PRAKTIS · {n} TAMA', 'PRAKTIS · {n} SAKTO'],
    ['MYSTERY · ROUND {n}', 'MISTERYO · ROUND {n}', 'MISTERYO · ROUND {n}'],
    ['NEW RULE', 'BAGONG PATAKARAN', 'BAG-ONG LAGDA'], ['NEW', 'BAGO', 'BAG-O'], ['WATCH OUT', 'INGAT', 'AMPING'], ['HOW IT WORKS', 'PAANO ITO GUMAGANA', 'UNSAON KINI'],
    ['BOSS ROUND', 'BOSS ROUND', 'BOSS ROUND'], ['NEXT RULE', 'SUSUNOD NA PATAKARAN', 'SUNOD NGA LAGDA'], ['Tap to continue', 'Pindutin para magpatuloy', 'Pinduta aron mopadayon'],
    ['You have 3 lives ♥♥♥. A mistake costs one. +1 life every 30 correct. It never stops getting harder.', 'May 3 buhay ka ♥♥♥. Bawat mali ay bawas na isa. +1 buhay kada 30 tama. Hindi tumitigil sa pagiging mahirap.', 'Aduna kay 3 ka kinabuhi ♥♥♥. Ang matag sayop mokuha og usa. +1 kinabuhi matag 30 nga sakto. Padayon kini nga mokalisod.'],
    ['Score as much as you can in 60 seconds. No single-round timer, but a mistake costs 3 seconds.', 'Mag-score hangga\'t kaya sa loob ng 60 segundo. Walang oras bawat round, pero ang mali ay bawas na 3 segundo.', 'Pag-score kutob sa imong mahimo sulod sa 60 segundos. Walay oras matag round, apan ang sayop mokuha og 3 segundos.'],
    ['Every round hides a surprise mix of rules. It is revealed just before the timer starts.', 'Bawat round ay may nakatagong halo ng patakaran. Ipapakita ito bago magsimula ang oras.', 'Matag round adunay tinagong sagol sa mga lagda. Ipakita kini sa dili pa mosugod ang oras.'],
    ['Everyone with this code gets exactly the same 25 challenges. One mistake ends it. Compare scores!', 'Lahat ng may code na ito ay may parehong 25 hamon. Isang mali, tapos. Paghambingin ang score!', 'Ang tanan nga adunay kini nga code makakuha sa parehas nga 25 ka hagit. Usa ka sayop, human. Ikumpara ang score!'],
    ['Every 10 correct answers: a bigger board and mixed rules. Beat it for double points and a power-up.', 'Bawat 10 tamang sagot: mas malaking board at halo-halong patakaran. Talunin para sa dobleng puntos at isang power-up.', 'Matag 10 ka sakto nga tubag: mas dako nga board ug sagol nga mga lagda. Pildiha aron makadobleng puntos ug usa ka power-up.'],
    ['❄️ Freeze stops the timer 3 s · 🛡️ Second Chance forgives one mistake · 💡 Hint dims some wrong tiles. Each once per run.', '❄️ Freeze: hinto ang oras 3 s · 🛡️ Second Chance: pinapatawad ang isang mali · 💡 Hint: pinalalabo ang ilang maling tile. Isang beses bawat laro.', '❄️ Freeze: mohunong ang oras 3 s · 🛡️ Second Chance: pasayloon ang usa ka sayop · 💡 Hint: palubogon ang pipila ka sayop nga tile. Kausa matag dula.'],
    ['Nice!', 'Galing!', 'Nindot!'], ['PERFECT', 'PERPEKTO', 'PERPEKTO'], ['BOSS BEATEN!', 'NATALO ANG BOSS!', 'NAPILDI ANG BOSS!'],
    ['LEGENDARY', 'ALAMAT', 'ALAMAT'], ['UNSTOPPABLE', 'DI MAPIGILAN', 'DILI MAPUGNGAN'], ['ON FIRE', 'NAG-AAPOY', 'NAGKALAYO'],
    ['SECOND CHANCE!', 'IKALAWANG PAGKAKATAON!', 'IKADUHANG HIGAYON!'], ['TIME FREEZE', 'HINTO ANG ORAS', 'HUNONG ANG ORAS'], ['SECOND CHANCE READY', 'HANDA ANG SECOND CHANCE', 'ANDAM ANG SECOND CHANCE'], ['HINT', 'PAHIWATIG', 'TIMAAN'],
    ['Tap the tile with the named color. The glowing one!', 'Pindutin ang tile na may binanggit na kulay. Ang kumikinang!', 'Pinduta ang tile nga adunay gihisgotan nga kolor. Ang nagsiga!'],
    ['Rules change as you score. NOT BLUE means: tap any tile that is not blue.', 'Nagbabago ang patakaran habang nag-i-score ka. Ang HINDI ASUL ay: pindutin ang kahit anong tile na hindi asul.', 'Mausab ang lagda samtang mo-score ka. Ang DILI ASUL nagpasabot: pinduta ang bisan unsang tile nga dili asul.'],
    ['Tricky one: read the WORD, not its paint color.', 'Mahirap ito: basahin ang SALITA, hindi ang kulay ng pintura.', 'Lisod kini: basaha ang PULONG, dili ang kolor sa pintura.'],
    ['The bar on top is your timer. Tap YELLOW before it runs out!', 'Ang bar sa itaas ang oras mo. Pindutin ang DILAW bago ito maubos!', 'Ang bar sa ibabaw mao ang imong oras. Pinduta ang DALAG sa dili pa kini mahurot!'],
    ['Too slow! The bar restarts. Tap YELLOW before it runs out.', 'Masyadong mabagal! Uulit ang bar. Pindutin ang DILAW bago maubos.', 'Hinay kaayo! Mosugod pag-usab ang bar. Pinduta ang DALAG sa dili pa mahurot.'],
    ['Not that one. Look at the glowing tile!', 'Hindi iyan. Tingnan ang kumikinang na tile!', 'Dili kana. Tan-awa ang nagsiga nga tile!'],
    ["Time's up! The outlined tile was right.", 'Ubos na ang oras! Ang naka-outline na tile ang tama.', 'Nahurot na ang oras! Ang naka-outline nga tile ang sakto.'],
    ['The outlined tile was right. Keep practising!', 'Ang naka-outline na tile ang tama. Magpatuloy sa pagsasanay!', 'Ang naka-outline nga tile ang sakto. Padayon sa pagbansay!'],
    // ---- game over ----
    ['WRONG COLOR', 'MALING KULAY', 'SAYOP NGA KOLOR'], ["TIME'S UP", 'UBOS NA ANG ORAS', 'NAHUROT ANG ORAS'], ['OUT OF LIVES', 'UBOS NA ANG BUHAY', 'NAHUROT ANG KINABUHI'],
    ['TIME! RUSH OVER', 'ORAS! TAPOS ANG RUSH', 'ORAS! HUMAN ANG RUSH'], ['DAILY COMPLETE!', 'TAPOS ANG HAMON NGAYON!', 'NAHUMAN ANG HAGIT KARON!'], ['CHALLENGE COMPLETE!', 'TAPOS ANG HAMON!', 'NAHUMAN ANG HAGIT!'],
    ['Daily challenge', 'Hamon ngayong araw', 'Hagit karong adlawa'], ['Challenge code', 'Hamon code', 'Code sa hagit'],
    ["Today's best", 'Pinakamataas ngayon', 'Labing taas karon'], ['Best score', 'Pinakamataas na score', 'Labing taas nga score'], ['Best endless', 'Pinakamataas (walang katapusan)', 'Labing taas (way katapusan)'],
    ['Best rush', 'Pinakamataas (rush)', 'Labing taas (rush)'], ['Best mystery', 'Pinakamataas (misteryo)', 'Labing taas (misteryo)'], ['Best on code', 'Pinakamataas sa code', 'Labing taas sa code'],
    ['Daily star earned!', 'Nakuha ang daily star!', 'Nakuha ang daily star!'], ['Already completed today', 'Natapos na ngayong araw', 'Nahuman na karong adlawa'],
    ['{n} more correct needed for the daily star', '{n} pang tama para sa daily star', '{n} pa ka sakto para sa daily star'],
    ['Unlocked:', 'Nabuksan:', 'Naablihan:'], ['Mission done:', 'Tapos ang misyon:', 'Nahuman ang misyon:'], ['Weekly done:', 'Tapos ang lingguhan:', 'Nahuman ang sinemana:'], ['Achievement:', 'Tagumpay:', 'Kalampusan:'],
    ['You beat your ghost!', 'Natalo mo ang multo mo!', 'Napildi nimo ang imong multo!'], ['#{n} in your {mode} records', '#{n} sa mga rekord mo sa {mode}', '#{n} sa imong mga rekord sa {mode}'],
    ['Level {n}', 'Level {n}', 'Level {n}'], ['LEVEL UP!', 'LEVEL UP!', 'LEVEL UP!'], ['Power-ups earned:', 'Nakuhang power-ups:', 'Nakuha nga power-ups:'], ['Next unlock:', 'Susunod na bubuksan:', 'Sunod nga maablihan:'],
    ['So close! Only {n} points from your best.', 'Ang lapit! {n} puntos na lang sa pinakamataas mo.', 'Duol na kaayo! {n} na lang ka puntos sa imong labing taas.'],
    ['NEW BEST!', 'BAGONG RECORD!', 'BAG-ONG RECORD!'], ['GAME OVER', 'TAPOS ANG LARO', 'HUMAN ANG DULA'], ['Correct', 'Tama', 'Sakto'], ['Best streak', 'Pinakamahabang streak', 'Labing taas nga streak'],
    ['RETRY', 'ULITIN', 'USBA'], ['SHARE', 'IBAHAGI', 'IPAAMBIT'], ['RECAP', 'BUOD', 'SUMARYO'], ['MENU', 'MENU', 'MENU'], ['📨 SEND THIS CODE + MY SCORE', '📨 IPADALA ANG CODE + SCORE KO', '📨 IPADALA ANG CODE + AKONG SCORE'],
    // ---- pause / settings ----
    ['PAUSED', 'NAKAHINTO', 'NAHUNONG'], ['RESUME', 'ITULOY', 'IPADAYON'], ['RESTART', 'ULITIN', 'SUGDI PAG-USAB'], ['SETTINGS', 'SETTINGS', 'SETTINGS'],
    ['Sound effects', 'Mga tunog', 'Mga tingog'], ['Music', 'Musika', 'Musika'], ['Music volume', 'Lakas ng musika', 'Kakusog sa musika'], ['Vibration', 'Pag-vibrate', 'Pag-vibrate'],
    ['Colorblind symbols', 'Simbolo para sa colorblind', 'Simbolo para sa colorblind'], ['A shape for every color, on tiles and instructions', 'May hugis ang bawat kulay, sa tile at sa instruksyon', 'Adunay porma ang matag kolor, sa tile ug sa instruksyon'],
    ['Tutorial at start', 'Tutorial sa simula', 'Tutorial sa sinugdanan'], ['Shows each time the game opens until you finish it once (always skippable)', 'Lalabas tuwing bubuksan ang laro hanggang matapos mo ito (puwedeng laktawan)', 'Mogawas matag abli sa dula hangtod mahuman nimo kini (pwede laktawan)'],
    ['Ghost of your best run', 'Multo ng pinakamagaling mong laro', 'Multo sa imong labing maayo nga dula'], ['Shows 👻 +/- points against your best run', 'Ipinapakita ang 👻 +/- puntos laban sa pinakamagaling mong laro', 'Gipakita ang 👻 +/- puntos batok sa imong labing maayo nga dula'],
    ['Battery saver graphics', 'Graphics na tipid sa baterya', 'Graphics nga tipid sa baterya'], ['Simpler, still background (for older phones)', 'Simple at di-gumagalaw na background (para sa lumang phone)', 'Simple ug dili molihok nga background (para sa daan nga phone)'],
    ['Reduced motion', 'Bawasan ang galaw', 'Pakunhoran ang lihok'], ['Calmer background, no shaking', 'Mas kalmadong background, walang yanig', 'Mas kalmado nga background, walay uyog'],
    ['Language', 'Wika', 'Pinulongan'], ['Install app', 'I-install ang app', 'I-install ang app'], ['INSTALL', 'I-INSTALL', 'I-INSTALL'],
    ['Add COLOR PANIC to your home screen. Works offline.', 'Idagdag ang COLOR PANIC sa home screen mo. Gumagana offline.', 'Idugang ang COLOR PANIC sa imong home screen. Molihok offline.'],
    ['Installed! Find COLOR PANIC on your home screen.', 'Na-install na! Hanapin ang COLOR PANIC sa home screen mo.', 'Na-install na! Pangitaa ang COLOR PANIC sa imong home screen.'], ['Larger text', 'Mas malaking teksto', 'Mas dako nga teksto'], ['Easier to read small labels', 'Mas madaling basahin ang maliliit na label', 'Mas sayon basahon ang gagmay nga label'],
    ['Left-handed layout', 'Layout para sa kaliwete', 'Layout para sa wala nga kamot'], ['Pause, power-ups and streak swap sides', 'Lilipat ng gilid ang pause, power-ups at streak', 'Mobalhin og kilid ang pause, power-ups ug streak'],
    ['Score pop-ups', 'Pop-up ng score', 'Pop-up sa score'], ['PERFECT +points and streak banners', 'PERPEKTO +puntos at streak banner', 'PERPEKTO +puntos ug streak banner'],
    ['Auto', 'Awtomatiko', 'Awtomatiko'], ['English', 'English', 'English'], ['Filipino', 'Filipino', 'Filipino'], ['Cebuano', 'Cebuano', 'Cebuano'],
    ['HOW TO PLAY', 'PAANO MAGLARO', 'UNSAON PAGDULA'], ['RESET PROGRESS', 'I-RESET ANG PROGRESO', 'I-RESET ANG PROGRESO'],
    ['ARE YOU SURE?', 'SIGURADO KA BA?', 'SIGURADO KA?'], ['YES, RESET', 'OO, I-RESET', 'OO, I-RESET'], ['CANCEL', 'KANSELAHIN', 'KANSELA'],
    ['RESET PROGRESS?', 'I-RESET ANG PROGRESO?', 'I-RESET ANG PROGRESO?'],
    ['Scores, statistics, levels, achievements, records, power-ups and unlocked styles will be deleted. Settings are kept.', 'Mabubura ang mga score, estadistika, level, tagumpay, rekord, power-ups at nabuksang estilo. Mananatili ang settings.', 'Mapapas ang mga score, estadistika, level, kalampusan, rekord, power-ups ug naablihan nga estilo. Magpabilin ang settings.'],
    ['Progress reset', 'Na-reset ang progreso', 'Na-reset ang progreso'],
    // ---- panels ----
    ['STATISTICS', 'ESTADISTIKA', 'ESTADISTIKA'], ['Overview', 'Pangkalahatan', 'Kinatibuk-an'], ['Classic', 'Klasik', 'Klasik'], ['Other modes', 'Ibang mode', 'Laing mode'],
    ['Challenges', 'Mga hamon', 'Mga hagit'], ['Trophies', 'Mga tropeo', 'Mga tropeo'], ['Level', 'Level', 'Level'], ['Total XP', 'Kabuuang XP', 'Kinatibuk-ang XP'],
    ['Games played', 'Mga nalarong laro', 'Mga gidula'], ['Play sessions', 'Mga session', 'Mga session'], ['Time played', 'Oras ng paglalaro', 'Oras sa pagdula'], ['Average session', 'Karaniwang session', 'Kasagaran nga session'],
    ['Average score', 'Karaniwang score', 'Kasagaran nga score'], ['Correct answers', 'Mga tamang sagot', 'Mga sakto nga tubag'], ['Best Endless', 'Pinakamataas sa Endless', 'Labing taas sa Endless'],
    ['Best Rush', 'Pinakamataas sa Rush', 'Labing taas sa Rush'], ['Best Mystery', 'Pinakamataas sa Mystery', 'Labing taas sa Mystery'], ['Code runs', 'Mga laro sa code', 'Mga dula sa code'],
    ['Daily stars', 'Mga daily star', 'Mga daily star'], ['Daily streak', 'Sunod-sunod na araw', 'Sunod-sunod nga adlaw'], ['Best daily challenge', 'Pinakamataas na daily', 'Labing taas nga daily'],
    ['Mission stars', 'Mga mission star', 'Mga mission star'], ['Weekly trophies', 'Lingguhang tropeo', 'Sinemanang tropeo'], ['Challenges completed', 'Mga natapos na hamon', 'Mga nahuman nga hagit'],
    ['Achievements', 'Mga tagumpay', 'Mga kalampusan'], ['Bosses beaten', 'Mga natalong boss', 'Mga napildi nga boss'], ['Perfect answers', 'Mga perpektong sagot', 'Mga perpekto nga tubag'],
    ['Ghosts beaten', 'Mga natalong multo', 'Mga napildi nga multo'], ['Power-ups used', 'Mga nagamit na power-up', 'Mga nagamit nga power-up'], ['{n} days', '{n} araw', '{n} ka adlaw'],
    ['STYLE', 'ESTILO', 'ESTILO'], ['Looks only: styles never make the game easier.', 'Itsura lang: hindi pinapadali ng estilo ang laro.', 'Hitsura lang: dili mapasayon sa estilo ang dula.'],
    ['TILES', 'MGA TILE', 'MGA TILE'], ['EFFECTS', 'MGA EPEKTO', 'MGA EPEKTO'], ['SOUNDS', 'MGA TUNOG', 'MGA TINGOG'], ['Selected', 'Napili', 'Napili'], ['Tap to use', 'Pindutin para gamitin', 'Pinduta aron gamiton'],
    ['✓ Selected', '✓ Napili', '✓ Napili'], ['Tap to travel', 'Pindutin para pumunta', 'Pinduta aron moadto'], ['🌍 BACKGROUNDS ARE NOW WORLDS ›', '🌍 MUNDO NA ANG MGA BACKGROUND ›', '🌍 KALIBUTAN NA ANG MGA BACKGROUND ›'],
    ['Locked: {x}', 'Naka-lock: {x}', 'Naka-lock: {x}'], ['Starter', 'Panimula', 'Sinugdanan'],
    ['Worlds change the background only. Tiles, colors and rules stay exactly the same.', 'Background lang ang binabago ng mundo. Pareho pa rin ang tile, kulay at patakaran.', 'Background ra ang usbon sa kalibutan. Parehas gihapon ang tile, kolor ug lagda.'],
    ['WORLD {n}', 'MUNDO {n}', 'KALIBUTAN {n}'], ['BONUS WORLD', 'BONUS NA MUNDO', 'BONUS NGA KALIBUTAN'],
    ['The original night-city glow.', 'Ang orihinal na liwanag ng lungsod sa gabi.', 'Ang orihinal nga siga sa siyudad sa gabii.'], ['Drifting stars and nebulas.', 'Mga lumulutang na bituin at nebula.', 'Mga naglutaw nga bituon ug nebula.'],
    ['Warm magma light and rising embers.', 'Mainit na liwanag ng magma at umaakyat na baga.', 'Init nga kahayag sa magma ug nagsaka nga baga.'], ['Deep blue water, light rays and bubbles.', 'Malalim na asul na tubig, sinag at bula.', 'Lawom nga asul nga tubig, silaw ug bula.'],
    ['A glowing grid in cyberspace.', 'Kumikinang na grid sa cyberspace.', 'Nagsiga nga grid sa cyberspace.'],
    ['Today\'s missions', 'Mga misyon ngayon', 'Mga misyon karon'], ['This week', 'Ngayong linggo', 'Karong semanaha'],
    ['Missions: +1 ★ and 25 XP each. Weekly: a trophy 🏆, 150 XP and a power-up each. Trophies unlock exclusive styles (Gem tiles, Fireworks, Minimal White).', 'Misyon: +1 ★ at 25 XP bawat isa. Lingguhan: tropeo 🏆, 150 XP at power-up bawat isa. Nagbubukas ang tropeo ng espesyal na estilo (Gem tiles, Fireworks, Minimal White).', 'Misyon: +1 ★ ug 25 XP matag usa. Sinemana: tropeo 🏆, 150 XP ug power-up matag usa. Moabli ang tropeo og espesyal nga estilo (Gem tiles, Fireworks, Minimal White).'],
    ['· {n} ★ · new at midnight', '· {n} ★ · bago pagdating ng hatinggabi', '· {n} ★ · bag-o inig tungang gabii'], ['· {n} 🏆 · {d} days left', '· {n} 🏆 · {d} araw pa', '· {n} 🏆 · {d} ka adlaw pa'], ['· {n} 🏆 · {d} day left', '· {n} 🏆 · {d} araw pa', '· {n} 🏆 · {d} ka adlaw pa'],
    ['Play {n} games', 'Maglaro ng {n} beses', 'Pagdula og {n} ka higayon'], ['Get {n} correct answers', 'Makakuha ng {n} tamang sagot', 'Pagkuha og {n} ka sakto nga tubag'],
    ['Reach a streak of {n} in one run', 'Umabot sa streak na {n} sa isang laro', 'Abti ang streak nga {n} sa usa ka dula'], ['Score {n} points in one run', 'Mag-score ng {n} sa isang laro', 'Pag-score og {n} sa usa ka dula'],
    ['Solve {n} {rule} rounds', 'Lutasin ang {n} round ng {rule}', 'Sulbaron ang {n} ka round sa {rule}'], ["Earn today's daily star", 'Kunin ang daily star ngayon', 'Kuhaa ang daily star karon'],
    ['Play {n} games this week', 'Maglaro ng {n} beses ngayong linggo', 'Pagdula og {n} ka higayon karong semanaha'], ['Beat {n} BOSS rounds', 'Talunin ang {n} BOSS round', 'Pildiha ang {n} ka BOSS round'],
    ['Score {n} in 60-SECOND RUSH', 'Mag-score ng {n} sa 60 SEGUNDONG RUSH', 'Pag-score og {n} sa 60 KA SEGUNDO NGA RUSH'], ['Score {n} in one ENDLESS run', 'Mag-score ng {n} sa isang ENDLESS', 'Pag-score og {n} sa usa ka ENDLESS'],
    ['Solve {n} MYSTERY rounds', 'Lutasin ang {n} MISTERYO round', 'Sulbaron ang {n} ka MISTERYO round'], ['Earn {n} daily stars this week', 'Kumuha ng {n} daily star ngayong linggo', 'Pagkuha og {n} ka daily star karong semanaha'],
    ['Reach a streak of {n}', 'Umabot sa streak na {n}', 'Abti ang streak nga {n}'],
    ['Score {n} in one run', 'Mag-score ng {n} sa isang laro', 'Pag-score og {n} sa usa ka dula'], ['Streak of {n}', 'Streak na {n}', 'Streak nga {n}'], ['{n} correct answers', '{n} tamang sagot', '{n} ka sakto nga tubag'],
    ['Earn {n} daily star', 'Kumuha ng {n} daily star', 'Pagkuha og {n} ka daily star'], ['Earn {n} daily stars', 'Kumuha ng {n} daily star', 'Pagkuha og {n} ka daily star'], ['Earn {n} mission stars', 'Kumuha ng {n} mission star', 'Pagkuha og {n} ka mission star'],
    ['Reach level {n}', 'Umabot sa level {n}', 'Abti ang level {n}'], ['Unlock {n} achievements', 'Magbukas ng {n} tagumpay', 'Pag-abli og {n} ka kalampusan'],
    ['Earn {n} weekly trophy', 'Kumuha ng {n} lingguhang tropeo', 'Pagkuha og {n} ka sinemanang tropeo'], ['Earn {n} weekly trophies', 'Kumuha ng {n} lingguhang tropeo', 'Pagkuha og {n} ka sinemanang tropeo'],
    ['Score {n} in one run ({left} to go)', 'Mag-score ng {n} sa isang laro ({left} pa)', 'Pag-score og {n} sa usa ka dula ({left} pa)'],
    ['{left} more game', '{left} pang laro', '{left} pa ka dula'], ['{left} more games', '{left} pang laro', '{left} pa ka dula'], ['Get a streak of {n} (best {cur})', 'Umabot sa streak na {n} (pinakamataas {cur})', 'Abti ang streak nga {n} (labing taas {cur})'],
    ['{left} more correct answer', '{left} pang tamang sagot', '{left} pa ka sakto nga tubag'], ['{left} more correct answers', '{left} pang tamang sagot', '{left} pa ka sakto nga tubag'],
    ['{left} more daily star', '{left} pang daily star', '{left} pa ka daily star'], ['{left} more daily stars', '{left} pang daily star', '{left} pa ka daily star'],
    ['{left} more mission star', '{left} pang mission star', '{left} pa ka mission star'], ['{left} more mission stars', '{left} pang mission star', '{left} pa ka mission star'],
    ['{left} more achievement', '{left} pang tagumpay', '{left} pa ka kalampusan'], ['{left} more achievements', '{left} pang tagumpay', '{left} pa ka kalampusan'],
    ['{left} more weekly trophy', '{left} pang lingguhang tropeo', '{left} pa ka sinemanang tropeo'], ['{left} more weekly trophies', '{left} pang lingguhang tropeo', '{left} pa ka sinemanang tropeo'],
    ['DAILY', 'ARAW-ARAW', 'ADLAW-ADLAW'], ['Challenges', 'Mga hamon', 'Mga hagit'], ['Goal', 'Layunin', 'Tumong'], ['12 correct', '12 tama', '12 sakto'], ["Today's best", 'Pinakamataas ngayon', 'Labing taas karon'],
    ['PLAY DAILY', 'LARUIN ANG DAILY', 'DULAA ANG DAILY'], ['{n} day streak', '{n} araw na sunod-sunod', '{n} ka adlaw nga sunod-sunod'],
    ['★ Completed today! Play again to beat your score.', '★ Tapos na ngayon! Maglaro ulit para talunin ang score mo.', '★ Nahuman na karon! Dula pag-usab aron pildihon ang imong score.'],
    ['Not completed yet. Get {n} correct for a star.', 'Hindi pa tapos. Kumuha ng {n} tama para sa star.', 'Wala pa mahuman. Pagkuha og {n} ka sakto para sa star.'],
    ['Same challenges for everyone today. Earn a ★ to unlock styles.', 'Pareho ang hamon para sa lahat ngayon. Kumuha ng ★ para magbukas ng estilo.', 'Parehas ang hagit sa tanan karon. Pagkuha og ★ aron maablihan ang estilo.'],
    // modes / codes / power-ups
    ['Make a code, send it to a friend, and you both get exactly the same 25 challenges. Not live multiplayer: you each play, then compare scores.', 'Gumawa ng code, ipadala sa kaibigan, at pareho kayong makakakuha ng parehong 25 hamon. Hindi ito live multiplayer: maglaro kayo, saka paghambingin ang score.', 'Paghimo og code, ipadala sa higala, ug parehas kamong makakuha sa parehas nga 25 ka hagit. Dili kini live multiplayer: magdula mo, dayon ikumpara ang score.'],
    ['YOUR CODE', 'CODE MO', 'IMONG CODE'], ['NEW CODE', 'BAGONG CODE', 'BAG-ONG CODE'], ['SEND CODE', 'IPADALA ANG CODE', 'IPADALA ANG CODE'], ['PLAY THIS CODE', 'LARUIN ANG CODE NA ITO', 'DULAA KINI NGA CODE'],
    ['GOT A CODE FROM A FRIEND?', 'MAY CODE KA MULA SA KAIBIGAN?', 'AYAW CODE GIKAN SA HIGALA?'], ["PLAY FRIEND'S CODE", 'LARUIN ANG CODE NG KAIBIGAN', 'DULAA ANG CODE SA HIGALA'], ['Played codes', 'Mga nalarong code', 'Mga gidula nga code'],
    ['No codes played yet.', 'Wala pang nalarong code.', 'Wala pay gidula nga code.'], ['WIN', 'PANALO', 'DAOG'], ['LOSE', 'TALO', 'PILDI'], ['TIE', 'TABLA', 'TABLA'],
    ['That code is not valid. Check the 6 letters and numbers (no O, I or L).', 'Hindi tama ang code. Suriin ang 6 na letra at numero (walang O, I o L).', 'Dili sakto ang code. Susiha ang 6 ka letra ug numero (walay O, I o L).'],
    ['You {a}', 'Ikaw {a}', 'Ikaw {a}'], ['Friend {b}', 'Kaibigan {b}', 'Higala {b}'],
    ['Share your code so a friend can try to beat {a}.', 'Ibahagi ang code para subukan ng kaibigan na talunin ang {a}.', 'Ipaambit ang code aron sulayan sa higala nga pildihon ang {a}.'],
    ['You win by {d}! ({a} vs {b})', 'Panalo ka ng {d}! ({a} laban sa {b})', 'Daog ka og {d}! ({a} batok {b})'], ['Your friend wins by {d}. ({a} vs {b})', 'Panalo ang kaibigan mo ng {d}. ({a} laban sa {b})', 'Daog ang imong higala og {d}. ({a} batok {b})'],
    ["It's a tie! ({a} each)", 'Tabla! ({a} bawat isa)', 'Tabla! ({a} matag usa)'],
    ['{code} is my COLOR PANIC challenge code. Can you beat me? Enter it in Modes → Challenge Code.', '{code} ang COLOR PANIC challenge code ko. Kaya mo ba akong talunin? Ilagay ito sa Modes → Challenge Code.', '{code} ang akong COLOR PANIC challenge code. Kaya ba nimo ko pildihon? Ibutang kini sa Modes → Challenge Code.'],
    ['Copied! Paste it to your friend: {c}', 'Nakopya! I-paste sa kaibigan mo: {c}', 'Nakopya! I-paste sa imong higala: {c}'], ['Send this code to your friend: {c}', 'Ipadala ang code na ito sa kaibigan mo: {c}', 'Ipadala kini nga code sa imong higala: {c}'],
    ['TIME FREEZE', 'HINTO ANG ORAS', 'HUNONG ANG ORAS'], ['SECOND CHANCE', 'IKALAWANG PAGKAKATAON', 'IKADUHANG HIGAYON'],
    ['Stops the timer for 3 seconds.', 'Pinapahinto ang oras nang 3 segundo.', 'Mohunong ang oras sulod sa 3 segundos.'], ['Arm it: your next mistake this run is forgiven.', 'Ihanda ito: papatawarin ang susunod mong mali.', 'Andama kini: pasayloon ang imong sunod nga sayop.'],
    ['Dims some wrong tiles. You still choose.', 'Pinalalabo ang ilang maling tile. Ikaw pa rin ang pipili.', 'Palubogon ang pipila ka sayop nga tile. Ikaw gihapon ang mopili.'],
    ['Each power-up works once per run, you can hold up to 5 of each, and they are off in Daily and Challenge Code runs so those scores stay fair. You never need them to win.', 'Isang beses lang bawat laro ang bawat power-up, hanggang 5 ang puwede mong hawakan, at patay ito sa Daily at Challenge Code para patas ang score. Hindi mo ito kailangan para manalo.', 'Kausa ra matag dula ang matag power-up, hangtod 5 ang pwede nimong kuptan, ug patay kini sa Daily ug Challenge Code aron patas ang score. Dili nimo kini kinahanglan aron modaog.'],
    ['How to earn:', 'Paano makuha:', 'Unsaon pagkuha:'], ['beat a BOSS round (up to 2 per run), level up, or finish a weekly challenge.', 'talunin ang BOSS round (hanggang 2 bawat laro), mag-level up, o tapusin ang lingguhang hamon.', 'pildiha ang BOSS round (hangtod 2 matag dula), mo-level up, o humana ang sinemanang hagit.'],
    ['FREEZE', 'HINTO', 'HUNONG'], ['2ND CHANCE', 'IKA-2 TSANSA', 'IKA-2 HIGAYON'],
    ['PRACTICE', 'PRAKTIS', 'PRAKTIS'], ["Train one rule with extra time. Mistakes don't end the run, and practice never changes your scores.", 'Sanayin ang isang patakaran na may dagdag na oras. Hindi natatapos ang laro sa mali, at hindi nagbabago ang score mo sa praktis.', 'Bansaya ang usa ka lagda nga adunay dugang oras. Dili mahuman ang dula sa sayop, ug dili mausab ang imong score sa praktis.'],
    // trophy room / recap
    ['Records', 'Mga rekord', 'Mga rekord'], ['Collection', 'Koleksyon', 'Koleksyon'], ['RUN RECAP', 'BUOD NG LARO', 'SUMARYO SA DULA'],
    ['{n} of {m} unlocked · bronze 50 XP · silver 100 XP · gold 200 XP', '{n} sa {m} ang bukas · bronze 50 XP · silver 100 XP · gold 200 XP', '{n} sa {m} ang abli · bronze 50 XP · silver 100 XP · gold 200 XP'],
    ['{n} correct', '{n} tama', '{n} sakto'], ['No runs yet in this mode. Play one to set your first record!', 'Wala pang laro sa mode na ito. Maglaro para sa unang rekord mo!', 'Wala pay dula niini nga mode. Dula aron sa imong unang rekord!'],
    ['🔒 Personal records on this phone. Online rankings are not available yet: the game is prepared for them, but nothing is uploaded and no account is needed.', '🔒 Personal na rekord sa phone na ito. Wala pang online ranking: handa na ang laro para dito, pero walang ina-upload at hindi kailangan ng account.', '🔒 Personal nga rekord niini nga phone. Wala pay online ranking: andam na ang dula para niini, apan walay i-upload ug dili kinahanglan og account.'],
    ['LEVEL {n}', 'LEVEL {n}', 'LEVEL {n}'], ['{cur} / {need} XP to level {n}', '{cur} / {need} XP para sa level {n}', '{cur} / {need} XP para sa level {n}'],
    ['🌍 Worlds', '🌍 Mga mundo', '🌍 Mga kalibutan'], ['🟥 Tiles', '🟥 Mga tile', '🟥 Mga tile'], ['✨ Effects', '✨ Mga epekto', '✨ Mga epekto'], ['🔊 Sounds', '🔊 Mga tunog', '🔊 Mga tingog'], ['🏅 Achievements', '🏅 Mga tagumpay', '🏅 Mga kalampusan'],
    ['Level rewards', 'Gantimpala sa level', 'Ganti sa level'], ['Start', 'Simula', 'Sugod'], ['Every new level also gives a power-up.', 'May power-up din sa bawat bagong level.', 'Adunay power-up usab sa matag bag-ong level.'],
    ['Accuracy', 'Katumpakan', 'Katukma'], ['Mistakes', 'Mga mali', 'Mga sayop'], ['Avg answer', 'Karaniwang sagot', 'Kasagaran nga tubag'], ['Fastest', 'Pinakamabilis', 'Labing paspas'],
    ['Run time', 'Haba ng laro', 'Gitas-on sa dula'], ['Lives lost', 'Nawalang buhay', 'Nawala nga kinabuhi'], ['Special rules solved', 'Mga espesyal na patakarang nalutas', 'Mga espesyal nga lagda nga nasulbad'],
    ['points', 'puntos', 'puntos'], ['Play a run to see its recap.', 'Maglaro muna para makita ang buod.', 'Dula una aron makita ang sumaryo.'],
    // ready / tutorial / misc
    ['TUTORIAL COMPLETE', 'TAPOS ANG TUTORIAL', 'NAHUMAN ANG TUTORIAL'], ["YOU'RE READY!", 'HANDA KA NA!', 'ANDAM NA KA!'], ['SEE ALL RULES', 'TINGNAN ANG LAHAT NG PATAKARAN', 'TAN-AWA ANG TANANG LAGDA'],
    ['In a real run the bar runs out fast, and one mistake ends it. More rules unlock as you score.', 'Sa totoong laro mabilis maubos ang bar, at isang mali lang tapos na. Mas maraming patakaran habang tumataas ang score.', 'Sa tinuod nga dula paspas mahurot ang bar, ug usa ka sayop human na. Daghan pang lagda samtang mosaka ang score.'],
    ["The tutorial won't show again. You can replay it any time in Settings → TUTORIAL. Try more modes, power-ups and challenge codes from the menu.", 'Hindi na lalabas ang tutorial. Puwede mo itong ulitin sa Settings → TUTORIAL. Subukan ang ibang mode, power-ups at challenge code sa menu.', 'Dili na mogawas ang tutorial. Pwede nimo kini usbon sa Settings → TUTORIAL. Sulayi ang ubang mode, power-ups ug challenge code sa menu.'],
    ['Skip tutorial ›', 'Laktawan ang tutorial ›', 'Laktawi ang tutorial ›'], ['GOT IT', 'SIGE', 'SIGE'],
    ['Read the instruction, tap the right tile before the bar runs out. One mistake ends the run. New rules unlock as you get better:', 'Basahin ang instruksyon at pindutin ang tamang tile bago maubos ang bar. Isang mali, tapos ang laro. May bagong patakaran habang gumagaling ka:', 'Basaha ang instruksyon ug pinduta ang sakto nga tile sa dili pa mahurot ang bar. Usa ka sayop, human ang dula. Adunay bag-ong lagda samtang molambo ka:'],
    ['(after {n} correct)', '(pagkatapos ng {n} tama)', '(human sa {n} ka sakto)'], ['(mode)', '(mode)', '(mode)'],
    ['Long-press the picture to save or share it.', 'Pindutin nang matagal ang larawan para i-save o ibahagi.', 'Pindota og dugay ang hulagway aron i-save o ipaambit.'], ['SAVE PICTURE', 'I-SAVE ANG LARAWAN', 'I-SAVE ANG HULAGWAY'],
    ['COLOR PANIC v2.3 · Works offline · No ads · No data leaves your phone', 'COLOR PANIC v2.3 · Gumagana offline · Walang ads · Walang data na lumalabas sa phone mo', 'COLOR PANIC v2.3 · Molihok offline · Walay ads · Walay data nga mogawas sa imong phone'],
    // share card
    ['NEW PERSONAL BEST', 'BAGONG PERSONAL RECORD', 'BAG-ONG PERSONAL RECORD'], ['BEAT MY GHOST', 'NATALO ANG MULTO KO', 'NAPILDI ANG AKONG MULTO'], ['MY SCORE', 'SCORE KO', 'AKONG SCORE'],
    ['CORRECT', 'TAMA', 'SAKTO'], ['ACCURACY', 'KATUMPAKAN', 'KATUKMA'], ['LEVEL', 'LEVEL', 'LEVEL'], ['Can you beat me?', 'Kaya mo ba akong talunin?', 'Kaya ba nimo ko pildihon?'], ['Beat me: code {c}', 'Talunin mo ako: code {c}', 'Pildiha ko: code {c}'],
    ["today's COLOR PANIC daily challenge", 'daily challenge ng COLOR PANIC ngayon', 'daily challenge sa COLOR PANIC karon'],
    ['I scored {s} in {where}! Streak {k}. Can you beat me?', 'Naka-{s} ako sa {where}! Streak {k}. Kaya mo ba akong talunin?', 'Naka-{s} ko sa {where}! Streak {k}. Kaya ba nimo ko pildihon?'],
    // ---- backup (2.3) ----
    ['Saving is not available on this device', 'Hindi puwedeng mag-save sa device na ito', 'Dili mahimo ang pag-save niini nga device'],
    ['Backup', 'Backup', 'Backup'],
    ['Save your progress as a code, or email it to yourself. No account needed.', 'I-save ang progreso mo bilang code, o i-email ito sa sarili mo. Walang account na kailangan.', 'I-save ang imong progreso isip code, o i-email kini sa imong kaugalingon. Walay account nga kinahanglan.'],
    ['BACKUP', 'BACKUP', 'BACKUP'],
    ['Your progress stays on this phone. To move it to a new phone, or keep it safe if the game is deleted, keep this code.', 'Nasa phone na ito ang progreso mo. Para ilipat sa bagong phone, o para ligtas kung mabura ang laro, itago ang code na ito.', 'Ania sa kini nga phone ang imong progreso. Aron ibalhin sa bag-ong phone, o aron luwas kung mapapas ang dula, tipigi kini nga code.'],
    ['YOUR BACKUP CODE', 'ANG IYONG BACKUP CODE', 'ANG IMONG BACKUP CODE'],
    ['COPY CODE', 'KOPYAHIN ANG CODE', 'KOPYAHA ANG CODE'],
    ['EMAIL IT TO YOURSELF (OPTIONAL)', 'I-EMAIL SA SARILI MO (OPSYONAL)', 'I-EMAIL SA IMONG KAUGALINGON (OPSYONAL)'],
    ['EMAIL IT TO ME', 'I-EMAIL SA AKIN', 'I-EMAIL KANAKO'],
    ['Your email is only used to open your own mail app. COLOR PANIC never saves it or sends it anywhere. If nothing opens, use COPY CODE and paste it into an email or a note.', 'Ginagamit lang ang email mo para buksan ang sarili mong mail app. Hindi ito sine-save o ipinapadala ng COLOR PANIC kahit saan. Kung walang magbukas, pindutin ang KOPYAHIN ANG CODE at i-paste sa email o note.', 'Gigamit ra ang imong email aron ablihan ang imong kaugalingong mail app. Dili kini i-save o ipadala sa COLOR PANIC bisan asa. Kung walay maablihan, pindota ang KOPYAHA ANG CODE ug i-paste sa email o note.'],
    ['RESTORE FROM A CODE', 'IBALIK GAMIT ANG CODE', 'IBALIK GAMIT ANG CODE'],
    ['RESTORE', 'IBALIK', 'IBALIK'],
    ['The code holds only game progress and settings: no name, no email, nothing about your phone. Anyone who has it can copy your progress, so keep it to yourself.', 'Progreso at settings lang ng laro ang laman ng code: walang pangalan, walang email, walang tungkol sa phone mo. Sinumang may hawak nito ay makakakopya ng progreso mo, kaya huwag itong ibigay.', 'Progreso ug settings ra sa dula ang sulod sa code: walay ngalan, walay email, walay bisan unsa bahin sa imong phone. Bisan kinsa nga adunay niini makakopya sa imong progreso, busa ayaw kini ihatag.'],
    ['My COLOR PANIC backup', 'Ang aking COLOR PANIC backup', 'Akong COLOR PANIC backup'],
    ['Keep this email. To restore: COLOR PANIC → Settings → Backup → paste the code below → RESTORE.', 'Itago ang email na ito. Para ibalik: COLOR PANIC → Settings → Backup → i-paste ang code sa ibaba → IBALIK.', 'Tipigi kini nga email. Aron ibalik: COLOR PANIC → Settings → Backup → i-paste ang code sa ubos → IBALIK.'],
    ['you@example.com', 'ikaw@example.com', 'ikaw@example.com'],
    ['Paste your backup code (or the whole email)', 'I-paste ang backup code mo (o ang buong email)', 'I-paste ang imong backup code (o ang tibuok email)'],
    ['Code copied', 'Nakopya ang code', 'Nakopya ang code'],
    ['Code selected: hold it and choose Copy', 'Napili ang code: pindutin nang matagal at piliin ang Copy', 'Napili ang code: pugngi kini ug pilia ang Copy'],
    ['That email address does not look right.', 'Mukhang mali ang email address na iyan.', 'Murag sayop kana nga email address.'],
    ['Paste your backup code first.', 'I-paste muna ang backup code mo.', 'I-paste una ang imong backup code.'],
    ['This code is incomplete or changed. Copy the whole code again.', 'Kulang o binago ang code na ito. Kopyahin ulit ang buong code.', 'Kulang o giusab kini nga code. Kopyaha pag-usab ang tibuok code.'],
    ['That is not a COLOR PANIC backup code.', 'Hindi iyan COLOR PANIC backup code.', 'Dili kana COLOR PANIC backup code.'],
    ['RESTORE THIS BACKUP?', 'IBALIK ANG BACKUP NA ITO?', 'IBALIK KINI NGA BACKUP?'],
    ['Level {l} · best score {b} · {g} games · {t} trophies. Your current progress on this phone will be replaced.', 'Level {l} · pinakamataas na score {b} · {g} laro · {t} tropeo. Mapapalitan ang kasalukuyang progreso sa phone na ito.', 'Level {l} · labing taas nga score {b} · {g} ka dula · {t} ka tropeo. Mailisan ang karon nga progreso niini nga phone.'],
  ];

  // achievements: name + description
  const ACH = [
    ['First Steps', 'Unang Hakbang', 'Unang Lakang'], ['Play your first game', 'Laruin ang unang laro mo', 'Dulaa ang imong unang dula'],
    ['Warming Up', 'Nag-iinit', 'Nag-init'], ['Score 100 in Classic', 'Mag-score ng 100 sa Klasik', 'Pag-score og 100 sa Klasik'],
    ['In the Zone', 'Nasa Zone', 'Anaa sa Zone'], ['Reach a streak of 10', 'Umabot sa streak na 10', 'Abti ang streak nga 10'],
    ['Boss Slayer', 'Pumatay ng Boss', 'Mamumuno sa Boss'], ['Beat a BOSS round', 'Talunin ang isang BOSS round', 'Pildiha ang usa ka BOSS round'],
    ['Regular', 'Suki', 'Suki'], ['Play 25 games', 'Maglaro ng 25 beses', 'Pagdula og 25 ka higayon'],
    ['Challenger', 'Manghahamon', 'Maghahagit'], ['Finish a challenge-code run', 'Tapusin ang isang challenge code', 'Humana ang usa ka challenge code'],
    ['Ghostbuster', 'Mangangaso ng Multo', 'Mangangayam sa Multo'], ['Beat your own ghost', 'Talunin ang sarili mong multo', 'Pildiha ang imong kaugalingong multo'],
    ['High Roller', 'Malaking Panalo', 'Dakong Daog'], ['Score 500 in Classic', 'Mag-score ng 500 sa Klasik', 'Pag-score og 500 sa Klasik'],
    ['Unstoppable', 'Di Mapigilan', 'Dili Mapugngan'], ['Reach a streak of 25', 'Umabot sa streak na 25', 'Abti ang streak nga 25'],
    ['Rule Book', 'Aklat ng Patakaran', 'Libro sa Lagda'], ['Meet all 8 rules', 'Makilala ang lahat ng 8 patakaran', 'Mailhan ang tanang 8 ka lagda'],
    ['Sharp Eyes', 'Matalas na Mata', 'Hait nga Mata'], ['Get 1,000 correct answers', 'Makakuha ng 1,000 tamang sagot', 'Pagkuha og 1,000 ka sakto nga tubag'],
    ['Survivor', 'Nakaligtas', 'Naluwas'], ['Score 1,000 in Endless', 'Mag-score ng 1,000 sa Endless', 'Pag-score og 1,000 sa Endless'],
    ['Rush Hour', 'Oras ng Rush', 'Oras sa Rush'], ['Score 400 in 60-Second Rush', 'Mag-score ng 400 sa 60 Segundong Rush', 'Pag-score og 400 sa 60 ka Segundo nga Rush'],
    ['Mystery Solver', 'Lutas-Misteryo', 'Tigsulbad sa Misteryo'], ['Solve 20 rounds in one Mystery run', 'Lutasin ang 20 round sa isang Misteryo', 'Sulbaron ang 20 ka round sa usa ka Misteryo'],
    ['Weekly Winner', 'Lingguhang Kampeon', 'Sinemanang Kampeon'], ['Complete a weekly challenge', 'Tapusin ang isang lingguhang hamon', 'Humana ang usa ka sinemanang hagit'],
    ['Dedicated', 'Dedikado', 'Dedikado'], ['Play 100 games', 'Maglaro ng 100 beses', 'Pagdula og 100 ka higayon'],
    ['Color Master', 'Dalubhasa sa Kulay', 'Agalon sa Kolor'], ['Score 1,500 in Classic', 'Mag-score ng 1,500 sa Klasik', 'Pag-score og 1,500 sa Klasik'],
    ['Untouchable', 'Di Matalo', 'Dili Mapildi'], ['Reach a streak of 50', 'Umabot sa streak na 50', 'Abti ang streak nga 50'],
    ['Boss Hunter', 'Mangangaso ng Boss', 'Mangangayam sa Boss'], ['Beat 25 BOSS rounds', 'Talunin ang 25 BOSS round', 'Pildiha ang 25 ka BOSS round'],
    ['Week Warrior', 'Mandirigma ng Linggo', 'Manggugubat sa Semana'], ['Play the daily challenge 7 days in a row', 'Laruin ang daily challenge nang 7 araw na sunod-sunod', 'Dulaa ang daily challenge sulod sa 7 ka adlaw nga sunod-sunod'],
    ['ACHIEVEMENT UNLOCKED', 'NABUKSAN ANG TAGUMPAY', 'NAABLIHAN ANG KALAMPUSAN']
  ];

  const LANGS = ['fil', 'ceb'];
  for (const [i, lang] of LANGS.entries()) {
    const d = CP.DICT[lang] = CP.DICT[lang] || {};
    for (const row of ROWS.concat(ACH)) d[row[0]] = row[i + 1];
  }

  const LABEL = { auto: 'Auto', en: 'English', fil: 'Filipino', ceb: 'Cebuano' };
  const originals = new WeakMap();   // text node -> its English text

  CP.I18N = {
    LANGS: ['en', 'fil', 'ceb'],
    LABEL,
    // 'auto' follows the phone's language (Filipino/Tagalog -> fil, Cebuano/Bisaya -> ceb, otherwise English)
    resolve(setting) {
      if (setting && setting !== 'auto') return setting;
      const langs = (root.navigator && (navigator.languages || [navigator.language])) || [];
      for (const l of langs) {
        const c = String(l || '').toLowerCase();
        if (c.startsWith('fil') || c.startsWith('tl')) return 'fil';
        if (c.startsWith('ceb')) return 'ceb';
        if (c.startsWith('en')) return 'en';
      }
      return 'en';
    },
    set(setting) {
      CP.lang = this.resolve(setting);
      if (root.document) { document.documentElement.lang = CP.lang === 'en' ? 'en' : CP.lang; this.translate(document.body); }
    },
    // translate the fixed text inside an element (remembers the English, so switching back works)
    translate(el) {
      if (!el || !root.document) return;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: n => (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
      });
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const n of nodes) {
        const raw = n.nodeValue, key = raw.trim();
        if (!key) continue;
        let en = originals.get(n);
        if (en === undefined) { en = key; if (!this.known(en)) continue; originals.set(n, en); }
        const out = CP.t(en), lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
        if (raw !== lead + out + trail) n.nodeValue = lead + out + trail;
      }
      el.querySelectorAll('[placeholder],[aria-label]').forEach(e => {
        for (const a of ['placeholder', 'aria-label']) {
          if (!e.hasAttribute(a)) continue;
          const k = 'data-en-' + a;
          if (!e.hasAttribute(k)) { if (!this.known(e.getAttribute(a))) continue; e.setAttribute(k, e.getAttribute(a)); }
          e.setAttribute(a, CP.t(e.getAttribute(k)));
        }
      });
    },
    // is this English text in the dictionary?
    known(text) { return Object.prototype.hasOwnProperty.call(CP.DICT.fil, text); }
  };

  // a few attributes and labels used only as attributes
  [['Statistics', 'Estadistika', 'Estadistika'], ['Trophy room', 'Silid ng tropeo', 'Kwarto sa tropeo'], ['Worlds', 'Mga mundo', 'Mga kalibutan'], ['Settings', 'Settings', 'Settings'],
   ['Level and XP', 'Level at XP', 'Level ug XP'], ['Pause', 'Ihinto', 'Hunonga'], ['Back', 'Bumalik', 'Balik'], ['Challenge code', 'Challenge code', 'Challenge code'],
   ['e.g. K7QM2X-1240', 'hal. K7QM2X-1240', 'pananglitan K7QM2X-1240'], ['Language: {x}', 'Wika: {x}', 'Pinulongan: {x}']]
    .forEach(r => LANGS.forEach((l, i) => { CP.DICT[l][r[0]] = r[i + 1]; }));
})(typeof window !== 'undefined' ? window : globalThis);
