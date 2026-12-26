// English / Arabic (Jordanian wording) text: on-screen strings (TXT) and every spoken line (SAY).
// Spoken lines are written from the child's side where they model speech ("I feel happy!"), short, one idea each.
import { SAY_AR } from './say_ar.js';
export const state = { lang: 'en' };
export const rtl = () => state.lang === 'ar';
export const setLang = l => { state.lang = l === 'ar' ? 'ar' : 'en'; document.documentElement.lang = state.lang; };

const TXT = {
  // hub
  title: ['Bunny Dash', 'الأرنب السريع'], sub: ['Move & Play', 'تحرّك والعب'],
  g_run: ['BUNNY RUN', 'سباق الأرنب'], g_copy: ['COPY THE BUNNY', 'قلّد الأرنب'], g_says: ['BUNNY SAYS', 'أرنوب بيقول'],
  moreGames: ['More games', 'ألعاب كمان'], lessGames: ['Back to favourites', 'رجوع للمفضّلة'],
  g_songs: ['ARABIC SONGS', 'أغانينا'], d_songs: ['sing and move in Arabic', 'غنّي واتحرّك'],
  songsPick: ['Pick a song', 'اختار أغنية'],
  songStyle_music: ['Songs: with music', 'الأغاني: مع موسيقى'], songStyle_duf: ['Songs: duf only', 'الأغاني: بالدف فقط'], songStyle_voice: ['Songs: voice only (no music)', 'الأغاني: بالصوت فقط (بدون موسيقى)'],
  g_hskt: ['HEAD, SHOULDERS, KNEES & TOES', 'راس، كتاف، ركب، وأصابع'], g_feel: ['MY FEELINGS SONG', 'غنّية مشاعري'], g_dance: ['DANCE PARTY', 'حفلة رقص'],
  g_freeze: ['FREEZE DANCE', 'ارقص واثبت'], g_exercise: ['EXERCISE', 'رياضة'], g_party: ['PLAY TOGETHER', 'نلعب مع بعض'], g_bubbles: ['BUBBLE POP', 'فقّع البالونات'],
  g_words: ['WORD CATCH', 'اصطاد الكلمة'], g_numbers: ['NUMBER HOP', 'نُط وعِدّ'], d_numbers: ['jump, clap, stomp, count', 'نُط، صفّق، دبدب، وعِدّ'],
  bravo1_w: ['GOOD JOB!', 'برافو!'], bravo2_w: ['EXCELLENT!', 'ممتاز!'], bravo3_w: ['WELL DONE!', 'يا سلام!'], bravo4_w: ['SUPER COUNTING!', 'عدّ رائع!'], bravo5_w: ['AMAZING!', 'مذهل!'], num_numeral_w: ['Find the number', 'لاقي الرقم'], num_many_w: ['How many?', 'كم واحد؟'], num_next_w: ['What comes next?', 'شو اللي بعده؟'], num_add_w: ['How many all together?', 'كم صاروا سوا؟'],
  g_calm: ['CALM CORNER', 'ركن الهدوء'],
  d_run: ['jump, duck, step', 'انط، انزل، تحرّك'], d_copy: ['do it like Bunny', 'اعمل مثل أرنوب'], d_says: ['listen, read, do', 'اسمع، اقرأ، اعمل'],
  d_hskt: ['sing and touch', 'غنّي والمس'], d_feel: ['sing how I feel', 'بغنّي شو بحس'], d_dance: ['copy the dance', 'قلّد الرقصة'], d_freeze: ['dance… and stop!', 'ارقص… ووقّف!'],
  d_exercise: ['count to ten', 'عدّ للعشرة'], d_party: ['2-4 players', '٢-٤ لاعبين'], d_bubbles: ['reach and pop', 'مدّ إيدك وفقّع'], d_words: ['read it, find it', 'اقرأها ولاقيها'], d_calm: ['slow and soft', 'بهدوء'],
  cat_all: ['ALL', 'الكل'], cat_little: ['LITTLE ONES', 'الصغار'], cat_move: ['MOVE', 'حركة'], cat_learn: ['LEARN', 'تعلّم'], cat_music: ['MUSIC', 'موسيقى'], cat_together: ['TOGETHER', 'مع بعض'],
  players: ['Players', 'اللاعبين'], scanBtn: ['SCAN THE ROOM', 'افحص الغرفة'], tvBtn: ['TV', 'التلفزيون'], grown: ['Grown-ups', 'الأهل'],
  // start
  start: ['START', 'ابدأ'], tapStart: ['Tap to start', 'اضغط للبدء'], playHere: ['PLAY ON THIS SCREEN', 'العب على هذه الشاشة'], playHereSub: ['mirror the phone to the TV', 'اعرض شاشة الهاتف على التلفزيون'],
  useTv: ['PHONE = CAMERA, TV = GAME', 'الهاتف كاميرا والتلفزيون لعبة'], useTvSub: ['open the TV page, type its number', 'افتح صفحة التلفزيون واكتب الرقم'],
  noCam: ['PLAY WITHOUT CAMERA', 'العب بدون كاميرا'], noCamSub: ['touch, keys or TV remote', 'لمس أو أزرار'], demo: ['WATCH A DEMO', 'شاهد عرض'],
  privacy: ['The camera picture never leaves this device. Only body-point numbers go to the TV.', 'صورة الكاميرا لا تغادر هذا الجهاز. فقط أرقام نقاط الجسم تذهب للتلفزيون.'],
  loading: ['Getting ready…', 'نجهّز…'], camFail: ['I can’t open the camera. Play with touch!', 'ما قدرت أفتح الكاميرا. العب باللمس!'],
  phoneOff: ['Phone not connected. On the phone, tap Play on a TV and type', 'الهاتف مش موصول. على الهاتف اضغط العب على التلفزيون واكتب'],
  phoneOff2: ['Phone not connected · code', 'الهاتف مش موصول · الرقم'],
  showCode: ['Connect phone', 'وصّل الهاتف'], newCode: ['New number', 'رقم جديد'], tryAgain: ['Try again', 'جرّب مرة كمان'],
  tvCode: ['On the phone, open this page and type:', 'على الهاتف افتح هذه الصفحة واكتب:'], tvWait: ['Waiting for the phone…', 'ننتظر الهاتف…'], tvOk: ['Phone connected!', 'الهاتف متصل!'],
  soundOn: ['Press OK for sound', 'اضغط OK للصوت'],
  // scan + calibration
  scanT: ['Room scan', 'فحص الغرفة'], scan1: ['Stand where I can see you, head to toes', 'وقّف وين بشوفك، من راسك لرجليك'], scanBack: ['Step back a little', 'ارجع لورا شوي'],
  scanLight: ['I need more light', 'بدّي ضو أكثر'], scanFound: ['I see', 'شايف'], p1: ['player', 'لاعب'], pn: ['players', 'لاعبين'],
  scanStill: ['Stand still…', 'اثبت…'], scanUp: ['Reach up high!', 'مدّ إيديك لفوق!'], scanHops: ['Three little jumps!', 'ثلاث نطّات صغار!'], scanSide: ['Step to the side… and back', 'خطوة عالجنب… وارجع'],
  scanDone: ['Ready!', 'جاهزين!'], skip: ['Skip', 'تخطّي'], next: ['NEXT', 'التالي'], rescan: ['Scan again', 'افحص من جديد'], trackTest: ['Tracking test', 'فحص الحركة'], points: ['points', 'نقطة'],
  // generic play
  JUMP: ['JUMP!', 'انط!'], DUCK: ['DUCK!', 'انزل!'], LEFT: ['LEFT!', 'شمال!'], RIGHT: ['RIGHT!', 'يمين!'], GO: ['GO!', 'يلّا!'], great: ['GREAT!', 'ممتاز!'], oops: ['OOPS!', 'أوبس!'],
  comeBack: ['Come back so I can see you!', 'ارجع حتى أشوفك!'], seeYou: ['Step back so I can see you!', 'ارجع لورا شوي، حتى أشوفك كلك!'],
  watchMe: ['Watch me again!', 'شوفني مرة كمان!'], together: ['Let’s do it together!', 'يلّا نعملها مع بعض!'], goodTry: ['Good try! Next one!', 'محاولة حلوة! اللي بعدها!'],
  didIt: ['did it', 'عملها'], again: ['AGAIN', 'مرة ثانية'], home: ['HOME', 'الرئيسية'], letsPlay: ['LET’S PLAY', 'يلّا نلعب'], faster: ['FASTER!', 'أسرع!'],
  allDone: ['ALL DONE!', 'خلصنا!'], youDidIt: ['You did it!', 'عملتها!'], stars: ['stars', 'نجوم'], breakT: ['Time for a break', 'وقت استراحة'],
  breakS: ['We played for a while. Drink some water!', 'لعبنا كثير. اشرب مي!'], keepPlay: ['Keep playing', 'كمّل لعب'], finish: ['Finish', 'خلص'],
  freeze: ['FREEZE!', 'اثبت!'], dance: ['DANCE!', 'ارقص!'], pop: ['POP!', 'فقّع!'], find: ['Find', 'لاقي'], yourTurn: ['Your turn!', 'دورك!'], leader: ['LEADER', 'القائد'],
  highfive: ['HIGH FIVE!', 'كفّك!'], jumpTog: ['JUMP TOGETHER!', 'نطّوا مع بعض!'], mirror: ['MIRROR ME', 'قلّدني'], battle: ['DANCE BATTLE', 'تحدّي الرقص'], race: ['EXERCISE RACE', 'سباق الرياضة'],
  need2: ['This game needs 2 players or more', 'هذه اللعبة بدها لاعبين أو أكثر'], breatheIn: ['Breathe in…', 'شهيق…'], breatheOut: ['Breathe out…', 'زفير…'],
  // exercises
  ex_jacks: ['JUMPING JACKS', 'نط وافتح'], ex_knees: ['HIGH KNEES', 'ركب لفوق'], ex_toes: ['TOE TOUCH', 'المس أصابع رجليك'], step_back_w: ['Step back so I can see all of you', 'ارجع شوي لورا لأشوفك كلك'], ex_squats: ['SQUATS', 'انزل واطلع'], ex_arms: ['ARMS UP', 'إيدين لفوق'], ex_hops: ['BUNNY HOPS', 'نطّات الأرنب'], ex_sides: ['SIDE HOPS', 'نط يمين وشمال'],
  // settings
  settings: ['Grown-ups corner', 'ركن الأهل'], back: ['Back', 'رجوع'], speed: ['Speed', 'السرعة'], sens: ['Body sensitivity', 'حساسية الجسم'], slow: ['slow', 'بطيء'], normal: ['normal', 'عادي'], fast: ['fast', 'سريع'],
  low: ['low', 'منخفضة'], high: ['high', 'عالية'], level: ['Level', 'المستوى'], lv_little: ['little (3–5)', 'صغار (٣-٥)'], lv_kid: ['kids (6–10)', 'أطفال (٦-١٠)'], lv_big: ['big (11+)', 'كبار (١١+)'],
  assist: ['easy timing', 'توقيت سهل'], voice: ['voice', 'الصوت'], music: ['music', 'موسيقى'], sound: ['sounds', 'مؤثرات'], calmFx: ['calm visuals', 'مؤثرات هادئة'], words: ['big words', 'كلمات كبيرة'], crowns: ['crowns in battles', 'تيجان بالتحدّي'], helpers: ['Helpers', 'مساعدات'], audio: ['Sound', 'الصوت'],
  h_hskt: ['HEAD & TOES SONG', 'غنّية راس وكتاف'], h_feel: ['FEELINGS SONG', 'غنّية مشاعري'], h_copy: ['COPY BUNNY', 'قلّد الأرنب'], h_party: ['TOGETHER', 'مع بعض'],
  skel: ['camera picture', 'صورة الكاميرا'], flip: ['flip left/right', 'عكس يمين/شمال'], lang: ['Language', 'اللغة'], cam: ['Camera', 'الكاميرا'], camWide: ['back wide', 'خلفية واسعة'], camBack: ['back', 'خلفية'], camFront: ['front', 'أمامية'],
  session: ['Session', 'الجلسة'], min: ['min', 'د'], progress: ['Progress', 'التقدّم'], today: ['today', 'اليوم'], chars: ['Characters', 'الشخصيات'], myFace: ['My face', 'وجهي'], playSetup: ['Play setup', 'طريقة اللعب'], setTab: ['Settings', 'الإعدادات'], howPlay: ['How to play', 'كيف نلعب'],
  pmSee: ['Stand where the camera sees you', 'وقّف وين الكاميرا بتشوفك'], pmDo: ['Do it like Bunny!', 'اعمل مثل أرنوب!'], pmYay: ['Yay!', 'برافو!'],
  pmTV: ['TV games', 'ألعاب التلفاز'],
  pmListen: ['I’m listening…', 'عم بسمعك…'], listen: ['Bunny listens', 'أرنوب بيسمع'], pmBack: ['Step back a little', 'ارجع لورا شوي'], pmHigher: ['Higher! ⬆', 'لفوق أكثر! ⬆'],
  pmOnHead: ['On your head!', 'على راسك!'], pmNose: ['Touch your nose!', 'المس منخارك!'], pmWider: ['Wider!', 'أوسع!'], pmSide: ['Side to side! 👋', 'يمين وشمال! 👋'],
  pmTogether: ['Let’s do it together!', 'يلّا مع بعض!'], pmGo: ['PLAY ON THIS PHONE', 'العب على الهاتف'],
  tvFound: ['Your TV is connected. Starting…', 'التلفاز متصل. نبدأ…'],
  mirroringHint: ['Already mirroring this screen to the TV? Go back and tap Play here: no number needed.', 'الشاشة معروضة على التلفاز؟ ارجعوا واضغطوا العب هنا: لا حاجة لرقم.'],
  faceHint: ['Put your child\'s face on the dancer. The photo stays on this device and is never sent anywhere.', 'ضعوا وجه طفلكم على الراقص. الصورة تبقى على هذا الجهاز ولا تُرسل لأي مكان.'],
  faceSelfie: ['Selfie camera', 'كاميرا السيلفي'], faceBack: ['Back camera', 'الكاميرا الخلفية'], facePhotos: ['From photos', 'من الصور'],
  faceRemove: ['Remove photo', 'حذف الصورة'], faceUse: ['Use my face', 'استخدم وجهي'], faceSave: ['Save', 'حفظ'],
  faceSoon: ['The costume is loading…', 'جاري تحميل الزي…'], childName: ['Name', 'الاسم'],
  moves: ['Moves', 'الحركات'], mJump: ['jump', 'نط'], mDuck: ['duck', 'نزول'], mSide: ['sides', 'جوانب'], on: ['on', 'شغّال'], off: ['off', 'مطفي'], reset: ['Reset progress', 'تصفير التقدّم'],
  info: ['About & privacy', 'عن اللعبة'],
};
export const t = key => { const e = TXT[key]; return e ? e[state.lang === 'ar' ? 1 : 0] : key; };
export const pick = pair => (Array.isArray(pair) ? pair[state.lang === 'ar' ? 1 : 0] : pair);

// Every spoken line: key -> [English, Arabic]. A recorded clip is used when assets/audio/voice/<lang>/<key>.m4a
// exists (see voice-manifest.json); otherwise the device's own offline voice reads the same text.
export const SAY = {
  hello: ['Hi! I’m Bunny! Let’s move together. Do it like me!', 'مرحبا! أنا أرنوب! يلّا نتحرك مع بعض. اعمل مثلي!'],
  see: ['Step back, so I can see all of you!', 'ارجع لورا شوي، حتى أشوفك كلك!'], like: ['Do it like me!', 'اعمل مثلي!'],
  up: ['Put your hands up!', 'ارفع إيديك لفوق!'], down: ['Put your hands down!', 'نزّل إيديك لتحت!'], jump: ['Jump! Jump in place!', 'انط! انط مكانك!'],
  left: ['Jump to the left!', 'انط على الشمال!'], right: ['Jump to the right!', 'انط على اليمين!'], turn: ['Turn around!', 'لف حوالين حالك!'],
  onhead: ['Put your hands on your head!', 'حط إيديك على راسك!'], song: ['Head, shoulders, knees and toes!', 'راس، كتاف، ركب، وأصابع!'],
  head: ['Head!', 'راس!'], shoulders: ['Shoulders!', 'كتاف!'], knees: ['Knees!', 'ركب!'], toes: ['Toes!', 'أصابع!'],
  yay1: ['Yay! Great job!', 'يا سلام! برافو!'], yay2: ['You did it!', 'عملتها!'], yay3: ['Super!', 'شاطر!'], yay4: ['Wow! Like me!', 'واو! مثلي تمام!'], yay5: ['High five!', 'كفك!'],
  again: ['Watch me again!', 'شوفني مرة كمان!'], together: ['Let’s do it together!', 'يلّا نعملها مع بعض!'], try: ['Good try! Next one!', 'محاولة حلوة! اللي بعدها!'],
  ready: ['You are ready! Let’s play!', 'إنت جاهز! يلّا نلعب!'],
  JUMP: ['Jump!', 'انط!'], DUCK: ['Duck!', 'انزل!'], LEFT: ['Go left!', 'شمال!'], RIGHT: ['Go right!', 'يمين!'], GO: ['Go!', 'يلّا!'], great: ['Great!', 'ممتاز!'],
  c_ready: ['Stand in the box!', 'وقّف جوّا المربع!'], still: ['Stand still!', 'اثبت!'], center: ['Move to the middle!', 'تعال عالنص!'], feet: ['Step back, show your feet!', 'ارجع لورا، فرجيني رجليك!'],
  hops: ['Now do three little jumps!', 'هلّأ انط ثلاث نطّات صغار!'], hopGo: ['I learned your jump!', 'تعلّمت نطّتك!'], cant: ['I can’t see you.', 'مش شايفك.'], comeBack: ['Come back so I can see you!', 'ارجع حتى أشوفك!'],
  oops: ['Oops! Try again!', 'أوبس! جرّب مرة ثانية!'], faster: ['Faster!', 'أسرع!'], dance: ['Dance with me! Copy my moves!', 'ارقص معي! اعمل مثل حركاتي!'],
  danceBattle: ['Dance battle! Copy my moves!', 'تحدي الرقص! اعملوا مثل حركاتي!'], ex_jacks: ['Jumping jacks!', 'نط وافتح!'], ex_knees: ['High knees! Up, up, up!', 'ركب لفوق! فوق، فوق، فوق!'], ex_toes: ['Reach down and touch your toes!', 'انزل والمس أصابع رجليك!'],
  tip_arms: ['Reach up high, all the way to the sky!', 'مدّ إيديك لفوق، للسما!'], tip_squats: ['Go down a little lower, like sitting on a chair!', 'انزل شوي كمان، كأنك قاعد على كرسي!'], tip_knees: ['Lift your knees up high!', 'ارفع ركبك لفوق!'], tip_toes: ['Reach down a little more!', 'انزل شوي كمان!'],
  step_back: ['Step back a little, so I can see all of you.', 'ارجع شوي لورا، لأشوفك كلك.'], ex_squats: ['Squats! Down and up!', 'انزل واطلع!'],
  ex_arms: ['Arms up, arms down!', 'إيدين لفوق، إيدين لتحت!'], ex_hops: ['Bunny hops!', 'نطّات الأرنب!'], ex_sides: ['Hop to the side!', 'نط على الجنب!'], highfive: ['Give a high five!', 'اعطوا كفّ!'],
  c_together: ['Jump together!', 'نطّوا مع بعض!'], w_eyes: ['Eyes!', 'عيون!'], w_ears: ['Ears!', 'دينين!'], w_mouth: ['Mouth!', 'تمّ!'], w_nose: ['Nose!', 'منخار!'],
  calm: ['Let’s calm down. Breathe slowly, and stretch with me.', 'يلّا نرتاح. تنفّس بشويش، وتمطّى معي.'],
  // ----- new lines for this build -----
  welcome: ['Hi! I’m Bunny! Let’s play!', 'مرحبا! أنا أرنوب! يلّا نلعب!'],
  scan_find: ['Stand where I can see you. Head to toes!', 'وقّف وين بشوفك. من راسك لرجليك!'], scan_one: ['I see one player!', 'شايف لاعب واحد!'], scan_two: ['I see two players!', 'شايف لاعبين!'],
  scan_three: ['I see three players!', 'شايف ثلاث لاعبين!'], scan_four: ['I see four players!', 'شايف أربع لاعبين!'], scan_up: ['Reach up high! Touch the sky!', 'مدّ إيديك لفوق! المس السما!'],
  scan_side: ['Take one step to the side. Now come back!', 'خطوة وحدة عالجنب. وهلّأ ارجع!'], scan_done: ['All set! I can see you move!', 'تمام! شايف حركتك!'],
  m_duck: ['Go down low! Bend your knees!', 'انزل لتحت! اثني ركبك!'], m_clap: ['Clap your hands!', 'صفّق بإيديك!'], m_stomp: ['Stomp your feet!', 'دبدب برجليك!'], m_wide: ['Make big wings!', 'اعمل جناحين كبار!'],
  m_hug: ['Give yourself a big hug!', 'احضن حالك حضن كبير!'], m_wave: ['Wave hello!', 'لوّح بإيدك!'], m_face: ['Touch your nose!', 'المس منخارك!'],
  says_intro: ['Bunny says! Listen, read, and do!', 'أرنوب بيقول! اسمع، اقرأ، واعمل!'], says_show: ['Like this!', 'هيك!'],
  i_did: ['I did it!', 'أنا عملتها!'], we_did: ['We did it!', 'إحنا عملناها!'], my_turn: ['My turn!', 'دوري!'],
  run_intro: ['Run with me! Jump, duck, and step to the side!', 'اركض معي! انط، انزل، وتحرّك عالجنب!'], run_word: ['You made a word!', 'عملت كلمة!'],
  freeze_intro: ['Dance when the music plays. Freeze when it stops!', 'ارقص لمّا الموسيقى تشتغل. واثبت لمّا توقّف!'], freeze: ['Freeze!', 'اثبت!'], freeze_go: ['Dance!', 'ارقص!'], freeze_ok: ['So still! Like a statue!', 'ثابت! مثل التمثال!'],
  num_intro: ['Let’s count together! Look, listen, and move!', 'يلّا نعِدّ سوا! شوف، اسمع، وتحرّك!'], num_jump: ['Jump this many times.', 'نُط هالعدد من المرّات.'], num_arms: ['Hands up and down, this many times.', 'إيديك لفوق ولتحت، هالعدد من المرّات.'],
  num_clap: ['Clap your hands this many times.', 'صفّق بإيديك هالعدد من المرّات.'], num_stomp: ['Stomp your feet this many times.', 'دبدب برجليك هالعدد من المرّات.'], num_turn: ['Turn around this many times.', 'لف حوالين حالك هالعدد من المرّات.'],
  bravo1: ['Good job!', 'برافو!'], bravo2: ['Excellent!', 'ممتاز!'], bravo3: ['Well done!', 'يا سلام عليك!'], bravo4: ['Super counting!', 'عدّ رائع!'], bravo5: ['Amazing!', 'مذهل!'],
  num_find: ['Find the number', 'لاقي الرقم'], num_many: ['How many? Count them, and pop the number.', 'كم واحد؟ عِدّهم وفقّع الرقم.'], num_next: ['What number comes next?', 'شو الرقم اللي بعده؟'], num_add: ['How many all together?', 'كم صاروا كلهم سوا؟'], num_yes: ['Yes! That is', 'صح! هاد'],
  bub_intro: ['Pop the bubbles with your hands!', 'فقّع البالونات بإيديك!'], bub_more: ['Reach up! More bubbles!', 'مدّ إيدك! في كمان!'],
  word_intro: ['Read the word. Find the picture. Pop it!', 'اقرأ الكلمة. لاقي الصورة. وفقّعها!'], word_find: ['Find the', 'لاقي'], word_yes: ['Yes! That is the', 'صح! هاي'],
  party_intro: ['Let’s play together!', 'يلّا نلعب مع بعض!'], mirror_intro: ['Copy the leader! Do what the leader does!', 'قلّدوا القائد! اعملوا مثله!'], mirror_swap: ['New leader!', 'قائد جديد!'],
  feel_intro: ['This is my feelings song. Sing and move with me!', 'هاي غنّية مشاعري. غنّي وتحرّك معي!'],
  feel_happy: ['I feel happy! Clap, clap, clap!', 'أنا مبسوط! صفّق، صفّق، صفّق!'], feel_strong: ['I feel strong! Stomp, stomp, stomp!', 'أنا قوي! دبدب، دبدب، دبدب!'],
  feel_big: ['I feel big! I reach up high!', 'أنا كبير! بمدّ إيدي لفوق!'], feel_bouncy: ['I feel bouncy! Jump, jump, jump!', 'أنا نطّاط! انط، انط، انط!'],
  feel_dizzy: ['I feel silly! I turn around!', 'أنا مهضوم! بلف حوالين حالي!'], feel_loved: ['I feel loved! I hug myself!', 'أنا محبوب! بحضن حالي!'],
  feel_calm: ['I feel calm. My hands go down.', 'أنا هادي. بنزّل إيديّ.'], feel_end: ['That is how I feel!', 'هيك أنا بحس!'],
  calm_in: ['Breathe in…', 'شهيق…'], calm_out: ['And breathe out…', 'وزفير…'], calm_end: ['All calm. Good job, my friend.', 'هدوء. برافو يا صديقي.'],
  break: ['We played a lot! Time for a little break.', 'لعبنا كثير! وقت استراحة صغيرة.'], bye: ['Bye bye! See you soon!', 'باي باي! بشوفك قريب!'],
  ex_intro: ['Let’s exercise! Count with me!', 'يلّا نتمرّن! عدّ معي!'], tv_ok: ['The TV is connected!', 'التلفزيون متصل!'],
};
for (let i = 1; i <= 10; i++) SAY['n' + i] = [['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][i - 1] + '!', ['واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة', 'عشرة'][i - 1] + '!'];

// Picture words for Word Catch and the runner: [key (prop sprite), English, Arabic]
export const NOUNS = [
  ['apple', 'APPLE', 'تفاحة'], ['banana', 'BANANA', 'موزة'], ['orange', 'ORANGE', 'برتقالة'], ['strawberry', 'STRAWBERRY', 'فراولة'], ['carrot', 'CARROT', 'جزرة'],
  ['star', 'STAR', 'نجمة'], ['heart', 'HEART', 'قلب'], ['balloon', 'BALLOON', 'بالون'], ['gift', 'GIFT', 'هدية'], ['crown', 'CROWN', 'تاج'],
  ['tree', 'TREE', 'شجرة'], ['sun', 'SUN', 'شمس'], ['cloud', 'CLOUD', 'غيمة'], ['house_red', 'HOUSE', 'بيت'], ['mushroom', 'MUSHROOM', 'فطر'], ['rainbow', 'RAINBOW', 'قوس قزح'],
];
for (const [k, en, ar] of NOUNS) SAY['noun_' + k] = [en.charAt(0) + en.slice(1).toLowerCase() + '!', ar + '!'];
// "what" questions for hyperlexic readers: answered by the picture, modelled as a full sentence afterwards
export const QUESTIONS = [
  { key: 'q_eat', q: ['What can I eat?', 'شو بقدر آكل؟'], a: ['apple', 'banana', 'orange', 'strawberry', 'carrot'], say: ['I can eat the', 'بقدر آكل'] },
  { key: 'q_sky', q: ['What is in the sky?', 'شو في بالسما؟'], a: ['sun', 'cloud', 'star', 'rainbow', 'balloon'], say: ['In the sky I see the', 'بالسما بشوف'] },
  { key: 'q_live', q: ['Where do I live?', 'وين بسكن؟'], a: ['house_red'], say: ['I live in the', 'بسكن في'] },
  { key: 'q_grow', q: ['What grows in the garden?', 'شو بيطلع بالحديقة؟'], a: ['tree', 'mushroom', 'carrot', 'strawberry'], say: ['In the garden grows the', 'بالحديقة بيطلع'] },
  { key: 'q_party', q: ['What is for my birthday?', 'شو لعيد ميلادي؟'], a: ['gift', 'balloon', 'crown'], say: ['For my birthday: the', 'لعيد ميلادي:'] },
];
for (const q of QUESTIONS) {
  SAY[q.key] = q.q;
  // the answer modelled back as a whole sentence: "I can eat the apple!"
  for (const a of q.a) { const n = NOUNS.find(x => x[0] === a); SAY[`a_${q.key}_${a}`] = [`${q.say[0]} ${n[1].toLowerCase()}!`, `${q.say[1]} ${n[2]}!`]; }
}
// the vowelled Arabic is what is shown and what is said
for (const k in SAY_AR) if (SAY[k]) SAY[k][1] = SAY_AR[k];
