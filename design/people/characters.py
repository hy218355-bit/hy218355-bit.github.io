"""個性のある20人（番号100〜119）の設定。2026年12月22日、オーナーの「キャラクター20人ほど増やそうかな　個性溢れる」。

顔立ち（目・鼻・輪郭）で差をつけない。髪型・小物・しぐさ・話し方で、ひと目で分かるようにする。かわいさを最優先にする。
nick＝ひと言で言うと、mark＝目印、look＝1年生の姿、hair＝2年・3年の髪、keep＝3年間変わらない目印、
pose＝1年・2年・3年の立ち姿、ref＝画風の見本にする今の部員の番号（顔は写さない）
"""
F,M='female','male'
def c(style,nick,mark,look,hair,keep,pose,mood,ref):
    return dict(style=style,nick=nick,mark=mark,look=look,hair=hair,keep=keep,pose=pose,mood=mood,ref=ref)
CHARACTERS={
100:c(F,'お日さまみたいな子','高いツインテールと赤いリボン','bright chestnut-brown hair in two bouncy high twin tails, light airy fringe','the same high twin tails, longer and softly curled at the ends|two lower, longer wavy twin tails, a little grown-up','a small red ribbon on each twin tail',
 'one arm raised high in a big cheerful wave|both small fists held up in front of the chest, full of energy|one hand on the hip, the other giving a warm thumbs-up','sunny and energetic, sparkling round eyes',(1,6,28)),
101:c(F,'いつも眠そうな子','ふわふわの髪と大きなカーディガン','very fluffy long wavy honey-brown hair with one small cowlick on top','the same fluffy hair, loosely tied at one side|long fluffy waves, half-up, still one small cowlick','an oversized cream knitted cardigan under or in place of the blazer, sleeves covering half of the hands, and dreamy half-lidded gentle eyes',
 'gently rubbing one eye with a sleeve-covered hand|a small sleepy stretch with both hands clasped loosely in front|hugging a small round cream cushion, peaceful','soft, dreamy, comfortable, adorable',(21,74,6)),
102:c(F,'いつも音楽を聴いている子','首の水色のヘッドホン','sleek dark ash-brown chin-length bob, slightly longer at the front, tucked behind one ear','the same sleek bob grown to the shoulders|a sleek shoulder-length cut, one side tucked behind the ear','pale sky-blue headphones worn around the neck',
 'one hand lightly touching the headphones at her neck, shy glance|holding one side of the headphones close to an ear, enjoying the sound|hands holding the headphones at the neck, calm small smile','quiet, cool and gentle',(14,75,3)),
103:c(F,'お嬢さま','大きな紺のリボンと巻き髪','long glossy light-brown hair with elegant soft ringlet curls, half-up','the same ringlet curls, longer, half-up|long elegant loose curls over one shoulder','a large navy satin bow at the back of the head, visible from the front on both sides',
 'hands folded neatly in front, very straight posture|a tiny graceful curtsy, lightly holding the sides of the skirt, skirt stays at knee length|one hand lightly at the chest, elegant and kind','refined, gracious, a little innocent of the world',(6,17,28)),
104:c(F,'本の虫','大きな丸めがねと長い三つ編み2本','dark brown hair in two long neat braids in front of the shoulders, straight fringe','two looser, thicker long braids|one thick long side braid','big round thin gold-rimmed glasses',
 'hugging a thick book to the chest with both arms|reading an open small book, looking up with a smile|holding a closed book in one arm, one finger adjusting the glasses','bookish, curious, warm',(17,72,1)),
105:c(F,'食いしん坊','おだんご2つとメロンパン','warm brown hair in two round buns on top of the head, light fringe, soft round happy cheeks','the same two buns with a few loose curls at the ears|two slightly lower buns with soft loose strands','two round buns with small yellow hair ties',
 'holding a melon-pan bread with both hands, delighted|taking a happy small bite of a melon-pan|offering half of a melon-pan toward the viewer with a kind smile','cheerful, cosy, always happy when eating',(3,28,75)),
106:c(F,'王子さまみたいな女の子','すらっと背が高いショートヘア','handsome airy short dark-brown hair with a side-swept fringe, tall slim girl, clearly a girl with a soft jaw and long lashes','the same airy short cut, slightly longer at the nape|an elegant short cut, one side tucked behind the ear','a small silver hairpin on one side',
 'one hand behind the neck, a little bashful|one hand on the chest, a gallant small bow|one hand held out toward the viewer as if escorting, gentle smile','gallant, kind, quietly cool',(69,3,14)),
107:c(F,'はずかしがりやさん','片目がかくれる前髪','soft black-brown medium-length hair, long fringe that covers one eye, the visible eye large and gentle','the same hair a little longer, the fringe held aside a little so that more of the eye peeks out|long soft hair, fringe pinned aside so both eyes are clearly visible, brave and happy','a small white flower hair clip',
 'both hands hiding the mouth with the sleeves, peeking shyly|fingertips together in front of the chest, a shy smile|hands folded in front, looking straight at the viewer with quiet courage','bashful, tender',(70,75,8)),
108:c(F,'おしゃれが大好きな子','カラフルなヘアピンとサイドテール','light brown hair in a high wavy side ponytail with a curled fringe','the same side ponytail, longer with bouncy curls|a low loose curly side ponytail, stylish','three colourful small hairpins (yellow, pink, mint) on the fringe',
 'a peace sign beside the cheek with a wink-free bright smile|adjusting a hairpin with one hand, the other on the hip|a relaxed peace sign at shoulder height','stylish, friendly, chatty',(6,77,71)),
109:c(F,'走るのが好きな子','日やけした肌と白いヘアバンド','sporty short dark hair with flipped ends, healthy sun-tanned skin','the same hair tied into a tiny short ponytail|a short sporty ponytail','a white sports headband and a small adhesive bandage on one knee',
 'jogging on the spot, cheerful|both hands on the hips, confident grin with lips softly open|one fist raised, ready to go','sporty, frank, refreshing',(69,14,55)),
110:c(F,'ふしぎな子','月と星のヘアピン','long straight silky pale ash-brown hair with one tiny curl standing up on top','the same long hair, one thin braid at the side|long silky hair, two thin side braids joined at the back','a gold crescent-moon hairpin and a small star hairpin',
 'looking up and pointing at something only she can see|head tilted, both hands forming a small round window|one palm up as if catching a star, mysterious smile','whimsical, dreamy, mysterious',(1,70,28)),
111:c(F,'しっかり者','おでこを出したポニーテールとバインダー','neat dark brown hair pulled back in a tidy ponytail with the whole forehead visible','the same tidy ponytail, longer, forehead visible|a neat braided bun, forehead visible','a dark green hair ribbon and thin-framed oval glasses',
 'holding a clipboard to the chest, earnest|writing on a clipboard with a pencil|clipboard under one arm, one index finger raised as if giving friendly advice','responsible, bright, dependable',(17,28,71)),
112:c(M,'わんこみたいな子','ふわふわの茶色い髪と八重歯','very fluffy light caramel-brown hair, round sparkling eyes','the same fluffy hair, a little longer|fluffy hair, tidier, forehead partly visible','one small cute snaggletooth visible when he smiles, and a loosened orange-tinted wristband on one wrist',
 'waving with both hands, leaning slightly forward, delighted|one arm raised high|hands behind the head, big friendly smile','puppy-like, loyal, cheerful',(98,9,99)),
113:c(M,'一匹おおかみに見える、やさしい子','長めの黒髪と肩の子猫','cool longish black hair covering the ears, slightly over the eyes','the same hair, a small half-up knot at the back|longish hair, half tied back, forehead partly visible','a tiny grey tabby kitten that follows him everywhere (in the full-body sheet only, never in the faces)',
 'hands in the trouser pockets, looking away shyly, the kitten sitting on his shoulder|carefully holding the kitten in both arms|the kitten on his shoulder, one finger petting it, tender smile','looks aloof, is very gentle',(9,99,97)),
114:c(M,'のんびり大きな子','大きな体とおにぎり','short soft black hair, big sturdy tall boy with a round gentle face and happily narrowed kind eyes','the same short hair, slightly longer on top|neat short hair, big and reassuring','a plump, big, reassuring build and rosy cheeks',
 'holding a large rice ball in both hands, happy|one hand scratching the cheek, the other holding a rice ball|both hands resting calmly on the belly, elbows close to the body, a big reassuring smile','easy-going, warm, like a big teddy bear',(86,0,88)),
115:c(M,'お調子者','ちょんまげ前髪','brown hair with the fringe tied up on top into a small sprout-like tuft, forehead fully visible','the same tuft, longer and floppier|hair swept back with a thin black hairband, forehead visible','a small green hair tie or hairband and mischievous eyebrows',
 'double peace signs, playful|one finger on his nose, laughing|one index finger pointing up beside the face as if announcing a joke, the other hand on the hip','playful, funny, mood maker',(98,99,9)),
116:c(M,'小さな負けずぎらい','ほっぺのばんそうこう','spiky short dark hair, small and short boy with big determined eyes','the same spiky hair, a little longer; still shorter than average|spiky hair, tidier; he has grown noticeably taller','a small adhesive bandage across one cheek',
 'standing on tiptoe with fists clenched, trying to look taller|arms crossed, cheeks slightly puffed|a proud fist on the chest, bright confident smile','fiery, competitive, lovable',(12,83,99)),
117:c(M,'はかせ','ねぐせと、耳にはさんだ鉛筆','dark brown bed hair sticking out in several directions','the same messy bed hair, slightly longer|still a little bed hair but tidier','big round black-rimmed glasses and a yellow pencil tucked behind one ear',
 'holding a small wooden metronome and examining it closely|one finger raised with a sudden bright idea|a rolled sheet of paper under one arm, adjusting the glasses','curious, brainy, slightly absent-minded',(91,85,4)),
118:c(M,'きらきらの王子さま','金茶のさらさら髪','silky light golden-brown hair, softly parted, long lashes','the same silky hair, a little longer|elegant silky hair, side-parted','a small white pocket handkerchief in the blazer breast pocket',
 'one hand on the chest, polite and a little shy|a graceful small bow with one arm across the waist|one hand offering a single small white daisy, warm smile','polished, courteous, sweet',(98,9,97)),
119:c(M,'おじいちゃんみたいに落ち着いた子','湯のみと、えんじ色のひざかけ','neat short black hair with a straight side parting, calm smiling narrow eyes','the same neat hair, slightly longer|neat side-parted hair, dignified','a dark red knitted scarf worn neatly around the neck',
 'holding a Japanese teacup with both hands, content|pouring tea from a small thermos into a cup|holding a teacup in one hand, serene warm smile','calm, old-fashioned, wise beyond his years',(80,92,82)),
}
