// More course content: useful phrases and grammar for every language, and the Russian course (alphabet + words).
// Lines are "front | reading (or empty) | meaning | note (optional)".
const L = (s) => s.trim().split("\n").map((l) => l.split("|").map((x) => x.trim()));

// ---- Phrases: three sets of ten (greetings, getting around, about you) ----
export const PHRASE_THEMES = ["greet", "around", "me"];
export const PHRASES = {
  es: L(`
Hola||Hello
Buenos días||Good morning
Buenas noches||Good evening / good night
¿Qué tal?||How's it going?
Muy bien, gracias||Very well, thanks
Por favor||Please
Gracias||Thank you
De nada||You're welcome
Perdón||Sorry / excuse me
Hasta luego||See you later
¿Dónde está el baño?||Where is the bathroom?
¿Cuánto cuesta?||How much does it cost?
Quiero esto||I want this
La cuenta, por favor||The bill, please
No entiendo||I don't understand
¿Habla inglés?||Do you speak English?
Más despacio, por favor||Slower, please
¿Cómo se dice...?||How do you say...?
A la izquierda||To the left
A la derecha||To the right
Me llamo Alex||My name is Alex
¿Cómo te llamas?||What's your name?
Tengo veinte años||I am twenty years old
Soy de Holanda||I'm from the Netherlands
Vivo en Ámsterdam||I live in Amsterdam
Me gusta el deporte||I like sport
Estoy cansado||I'm tired
Tengo hambre||I'm hungry
Estoy aprendiendo español||I'm learning Spanish
Encantado||Nice to meet you
`),
  fr: L(`
Bonjour||Hello / good morning
Bonsoir||Good evening
Salut||Hi (informal)
Comment ça va ?||How are you?
Ça va bien, merci||I'm fine, thanks
S'il vous plaît||Please (polite)
Merci beaucoup||Thank you very much
De rien||You're welcome
Pardon||Sorry / excuse me
À bientôt||See you soon
Où sont les toilettes ?||Where is the toilet?
Combien ça coûte ?||How much does it cost?
Je voudrais ceci||I would like this
L'addition, s'il vous plaît||The bill, please
Je ne comprends pas||I don't understand
Vous parlez anglais ?||Do you speak English?
Plus lentement, s'il vous plaît||Slower, please
Comment dit-on... ?||How do you say...?
À gauche||To the left
À droite||To the right
Je m'appelle Alex||My name is Alex
Comment tu t'appelles ?||What's your name?
J'ai vingt ans||I am twenty years old
Je viens des Pays-Bas||I come from the Netherlands
J'habite à Amsterdam||I live in Amsterdam
J'aime le sport||I like sport
Je suis fatigué||I'm tired
J'ai faim||I'm hungry
J'apprends le français||I'm learning French
Enchanté||Nice to meet you
`),
  de: L(`
Hallo||Hello
Guten Morgen||Good morning
Guten Abend||Good evening
Wie geht's?||How's it going?
Gut, danke||Good, thanks
Bitte||Please / you're welcome
Danke schön||Thank you very much
Entschuldigung||Excuse me / sorry
Tschüss||Bye
Bis später||See you later
Wo ist die Toilette?||Where is the toilet?
Wie viel kostet das?||How much is it?
Ich möchte das||I would like that
Die Rechnung, bitte||The bill, please
Ich verstehe nicht||I don't understand
Sprechen Sie Englisch?||Do you speak English? (polite)
Langsamer, bitte||Slower, please
Wie sagt man...?||How do you say...?
Links||Left
Rechts||Right
Ich heiße Alex||My name is Alex
Wie heißt du?||What's your name?
Ich bin zwanzig Jahre alt||I am twenty years old
Ich komme aus den Niederlanden||I come from the Netherlands
Ich wohne in Amsterdam||I live in Amsterdam
Ich mache gern Sport||I like doing sport
Ich bin müde||I'm tired
Ich habe Hunger||I'm hungry
Ich lerne Deutsch||I'm learning German
Freut mich||Nice to meet you
`),
  it: L(`
Ciao||Hi / bye
Buongiorno||Good morning
Buonasera||Good evening
Come stai?||How are you?
Bene, grazie||Fine, thanks
Per favore||Please
Grazie mille||Thanks a lot
Prego||You're welcome
Scusi||Excuse me (polite)
A dopo||See you later
Dov'è il bagno?||Where is the bathroom?
Quanto costa?||How much does it cost?
Vorrei questo||I would like this
Il conto, per favore||The bill, please
Non capisco||I don't understand
Parla inglese?||Do you speak English? (polite)
Più piano, per favore||Slower, please
Come si dice...?||How do you say...?
A sinistra||To the left
A destra||To the right
Mi chiamo Alex||My name is Alex
Come ti chiami?||What's your name?
Ho vent'anni||I am twenty years old
Vengo dai Paesi Bassi||I come from the Netherlands
Abito ad Amsterdam||I live in Amsterdam
Mi piace lo sport||I like sport
Sono stanco||I'm tired
Ho fame||I'm hungry
Sto imparando l'italiano||I'm learning Italian
Piacere||Nice to meet you
`),
  pt: L(`
Olá||Hello
Bom dia||Good morning
Boa noite||Good evening / good night
Tudo bem?||All good? / How are you?
Tudo bem, obrigado||All good, thanks
Por favor||Please
Obrigado||Thank you (said by a man; a woman says obrigada)
De nada||You're welcome
Desculpa||Sorry
Até logo||See you later
Onde fica o banheiro?||Where is the bathroom?
Quanto custa?||How much does it cost?
Eu quero isso||I want this
A conta, por favor||The bill, please
Não entendo||I don't understand
Você fala inglês?||Do you speak English?
Mais devagar, por favor||Slower, please
Como se diz...?||How do you say...?
À esquerda||To the left
À direita||To the right
Meu nome é Alex||My name is Alex
Qual é o seu nome?||What's your name?
Tenho vinte anos||I am twenty years old
Sou da Holanda||I'm from the Netherlands
Moro em Amsterdã||I live in Amsterdam
Eu gosto de esporte||I like sport
Estou cansado||I'm tired
Estou com fome||I'm hungry
Estou aprendendo português||I'm learning Portuguese
Prazer||Nice to meet you
`),
  ja: L(`
こんにちは|konnichiwa|Hello
おはようございます|ohayō gozaimasu|Good morning (polite)
こんばんは|konbanwa|Good evening
お元気ですか|o-genki desu ka|How are you?
元気です|genki desu|I'm fine
お願いします|onegai shimasu|Please (asking for something)
ありがとう|arigatō|Thank you
どういたしまして|dō itashimashite|You're welcome
すみません|sumimasen|Excuse me / sorry
またね|mata ne|See you
トイレはどこですか|toire wa doko desu ka|Where is the toilet?
いくらですか|ikura desu ka|How much is it?
これをください|kore o kudasai|This one, please
お会計お願いします|okaikei onegai shimasu|The bill, please
わかりません|wakarimasen|I don't understand
英語を話せますか|eigo o hanasemasu ka|Can you speak English?
ゆっくりお願いします|yukkuri onegai shimasu|Slowly, please
…は日本語で何ですか|... wa nihongo de nan desu ka|What is ... in Japanese?
左|hidari|Left
右|migi|Right
アレックスです|Arekkusu desu|I'm Alex
お名前は何ですか|o-namae wa nan desu ka|What's your name?
二十歳です|hatachi desu|I'm twenty (20 has its own word: hatachi)
オランダから来ました|Oranda kara kimashita|I came from the Netherlands
アムステルダムに住んでいます|Amusuterudamu ni sunde imasu|I live in Amsterdam
スポーツが好きです|supōtsu ga suki desu|I like sport
疲れました|tsukaremashita|I'm tired
お腹がすきました|onaka ga sukimashita|I'm hungry
日本語を勉強しています|nihongo o benkyō shite imasu|I'm studying Japanese
はじめまして|hajimemashite|Nice to meet you
`),
  ko: L(`
안녕하세요|annyeonghaseyo|Hello (polite)
안녕|annyeong|Hi / bye (informal)
잘 지냈어요?|jal jinaesseoyo?|How have you been?
잘 지냈어요|jal jinaesseoyo|I've been well
감사합니다|gamsahamnida|Thank you
고마워|gomawo|Thanks (informal)
천만에요|cheonmaneyo|You're welcome
죄송합니다|joesonghamnida|I'm sorry (polite)
실례합니다|sillyehamnida|Excuse me
또 봐요|tto bwayo|See you again
화장실이 어디예요?|hwajangsiri eodiyeyo?|Where is the bathroom?
얼마예요?|eolmayeyo?|How much is it?
이거 주세요|igeo juseyo|This, please
계산해 주세요|gyesanhae juseyo|The bill, please
이해 못 해요|ihae mot haeyo|I don't understand
영어 할 줄 아세요?|yeongeo hal jul aseyo?|Can you speak English?
천천히 말해 주세요|cheoncheonhi malhae juseyo|Please speak slowly
한국어로 뭐예요?|hangugeoro mwoyeyo?|What is it in Korean?
왼쪽|oenjjok|Left
오른쪽|oreunjjok|Right
제 이름은 알렉스예요|je ireumeun Alleksseuyeyo|My name is Alex
이름이 뭐예요?|ireumi mwoyeyo?|What's your name?
저는 스무 살이에요|jeoneun seumu sarieyo|I'm twenty
네덜란드에서 왔어요|nedeollandeueseo wasseoyo|I came from the Netherlands
암스테르담에 살아요|amseuteredame sarayo|I live in Amsterdam
운동을 좋아해요|undongeul joahaeyo|I like sport
피곤해요|pigonhaeyo|I'm tired
배고파요|baegopayo|I'm hungry
한국어를 배우고 있어요|hangugeoreul baeugo isseoyo|I'm learning Korean
만나서 반가워요|mannaseo bangawoyo|Nice to meet you
`),
  zh: L(`
你好|nǐ hǎo|Hello
早上好|zǎoshang hǎo|Good morning
晚上好|wǎnshang hǎo|Good evening
你好吗？|nǐ hǎo ma?|How are you?
我很好，谢谢|wǒ hěn hǎo, xièxie|I'm fine, thanks
请|qǐng|Please
谢谢|xièxie|Thank you
不客气|bú kèqi|You're welcome
对不起|duìbuqǐ|Sorry
再见|zàijiàn|Goodbye
洗手间在哪里？|xǐshǒujiān zài nǎlǐ?|Where is the bathroom?
多少钱？|duōshao qián?|How much is it?
我要这个|wǒ yào zhège|I want this
买单|mǎidān|The bill, please
我听不懂|wǒ tīng bù dǒng|I don't understand (spoken)
你会说英语吗？|nǐ huì shuō Yīngyǔ ma?|Can you speak English?
请说慢一点|qǐng shuō màn yìdiǎn|Please speak more slowly
…用中文怎么说？|... yòng Zhōngwén zěnme shuō?|How do you say ... in Chinese?
左边|zuǒbian|Left side
右边|yòubian|Right side
我叫亚历克斯|wǒ jiào Yàlìkèsī|My name is Alex
你叫什么名字？|nǐ jiào shénme míngzi?|What's your name?
我二十岁|wǒ èrshí suì|I'm twenty
我是荷兰人|wǒ shì Hélán rén|I'm Dutch
我住在阿姆斯特丹|wǒ zhù zài Āmǔsītèdān|I live in Amsterdam
我喜欢运动|wǒ xǐhuan yùndòng|I like sport
我累了|wǒ lèi le|I'm tired
我饿了|wǒ è le|I'm hungry
我在学中文|wǒ zài xué Zhōngwén|I'm learning Chinese
很高兴认识你|hěn gāoxìng rènshi nǐ|Nice to meet you
`),
  ru: L(`
Привет|privet|Hi (informal)
Здравствуйте|zdravstvuyte|Hello (polite)
Доброе утро|dobroye utro|Good morning
Как дела?|kak dela?|How are you?
Хорошо, спасибо|khorosho, spasibo|Good, thanks
Пожалуйста|pozhaluysta|Please / you're welcome
Спасибо|spasibo|Thank you
Извините|izvinite|Excuse me / sorry
Пока|poka|Bye (informal)
До свидания|do svidaniya|Goodbye
Где туалет?|gde tualet?|Where is the toilet?
Сколько стоит?|skolko stoit?|How much is it?
Я хочу это|ya khochu eto|I want this
Счёт, пожалуйста|schyot, pozhaluysta|The bill, please
Я не понимаю|ya ne ponimayu|I don't understand
Вы говорите по-английски?|vy govorite po-angliyski?|Do you speak English?
Медленнее, пожалуйста|medlenneye, pozhaluysta|Slower, please
Как сказать...?|kak skazat...?|How do you say...?
Налево|nalevo|To the left
Направо|napravo|To the right
Меня зовут Алекс|menya zovut Aleks|My name is Alex
Как тебя зовут?|kak tebya zovut?|What's your name?
Мне двадцать лет|mne dvadtsat let|I am twenty
Я из Нидерландов|ya iz Niderlandov|I'm from the Netherlands
Я живу в Амстердаме|ya zhivu v Amsterdame|I live in Amsterdam
Я люблю спорт|ya lyublyu sport|I love sport
Я устал|ya ustal|I'm tired (said by a man)
Я голоден|ya goloden|I'm hungry (said by a man)
Я учу русский|ya uchu russkiy|I'm learning Russian
Очень приятно|ochen priyatno|Nice to meet you
`),
};

// ---- Grammar: sets with a short explanation (note) and example cards ----
export const GRAMMAR = {
  es: [
    { theme: "present", note: "Regular verbs in the present: drop -ar, -er or -ir and add the ending for the person. -ar: o, as, a, amos, áis, an. -er: o, es, e, emos, éis, en. -ir like -er, but nosotros -imos.", items: L(`
hablo||I speak|hablar: -o for "I"
hablas||you speak|-as for "you"
habla||he/she speaks|-a for he/she
hablamos||we speak|-amos for "we"
como||I eat|comer: -o for "I"
comes||you eat|-er verbs: -es
vivimos||we live|vivir: -imos for "we"
viven||they live|-en for "they"
`) },
    { theme: "be", note: "Spanish has two verbs for 'to be'. Ser = what something is (identity, origin, character). Estar = how or where something is right now (mood, place).", items: L(`
soy||I am (ser)|who or what you are
eres||you are (ser)|
es||he/she is (ser)|
estoy||I am (estar)|state or place
estás||you are (estar)|
está||he/she is (estar)|
Soy holandés||I am Dutch|origin → ser
Estoy en casa||I am at home|place → estar
`) },
    { theme: "basics", note: "Nouns are masculine (el, un) or feminine (la, una). Plurals add -s or -es: los, las. Adjectives come after the noun and match it.", items: L(`
el libro||the book|masculine
la casa||the house|feminine
los libros||the books|plural
una casa blanca||a white house|adjective after the noun, feminine -a
No hablo||I don't speak|no before the verb
¿Hablas inglés?||Do you speak English?|questions: just raise the tone
`) },
  ],
  fr: [
    { theme: "present", note: "Regular -er verbs: drop -er and add e, es, e, ons, ez, ent. The e/es/e/ent endings sound the same. Être (to be) and avoir (to have) are irregular: learn them by heart.", items: L(`
je parle||I speak|-e
tu parles||you speak|-es (silent s)
nous parlons||we speak|-ons
vous parlez||you speak (plural/polite)|-ez
je suis||I am|être
tu es||you are|être
j'ai||I have|avoir
nous avons||we have|avoir
`) },
    { theme: "basics", note: "Nouns are masculine (le, un) or feminine (la, une); le/la become l' before a vowel. Negation wraps the verb: ne ... pas.", items: L(`
le livre||the book|masculine
la maison||the house|feminine
l'eau||the water|l' before a vowel
les livres||the books|plural
Je ne parle pas||I don't speak|ne ... pas around the verb
Est-ce que tu parles anglais ?||Do you speak English?|est-ce que makes a question
`) },
  ],
  de: [
    { theme: "present", note: "Most verbs: drop -en and add e, st, t, en, t, en. Sein (to be) and haben (to have) are irregular. The verb is always the second element in a statement.", items: L(`
ich spiele||I play|-e
du spielst||you play|-st
er spielt||he plays|-t
wir spielen||we play|-en
ich bin||I am|sein
du bist||you are|sein
ich habe||I have|haben
Heute spiele ich Fußball||Today I play football|verb second: it jumps before ich
`) },
    { theme: "basics", note: "Three genders: der (masculine), die (feminine), das (neuter). Plural is always die. Learn every noun with its article. Nouns are written with a capital.", items: L(`
der Tisch||the table|masculine
die Tür||the door|feminine
das Buch||the book|neuter
die Bücher||the books|plural always die
Ich spiele nicht||I don't play|nicht after the verb
Sprichst du Englisch?||Do you speak English?|questions: verb first
`) },
  ],
  it: [
    { theme: "present", note: "Regular verbs: -are, -ere, -ire. For -are: o, i, a, iamo, ate, ano. Essere (to be) and avere (to have) are irregular.", items: L(`
parlo||I speak|-o
parli||you speak|-i
parla||he/she speaks|-a
parliamo||we speak|-iamo
sono||I am|essere
sei||you are|essere
ho||I have|avere (h is silent)
abbiamo||we have|avere
`) },
    { theme: "basics", note: "Masculine nouns often end in -o (il, un), feminine in -a (la, una). Plurals: -o → -i, -a → -e. Negation: non before the verb.", items: L(`
il libro||the book|masculine
la casa||the house|feminine
i libri||the books|plural -i
le case||the houses|plural -e
Non parlo||I don't speak|non before the verb
Parli inglese?||Do you speak English?|questions: just the tone
`) },
  ],
  pt: [
    { theme: "present", note: "Regular verbs in Brazilian Portuguese: -ar: o, a (você/ele), amos, am. Ser = permanent 'to be', estar = for now, like Spanish.", items: L(`
eu falo||I speak|-o
você fala||you speak|-a (você uses the he/she form)
nós falamos||we speak|-amos
eles falam||they speak|-am
eu sou||I am (ser)|identity
eu estou||I am (estar)|state, place
eu tenho||I have|ter
Não falo||I don't speak|não before the verb
`) },
  ],
  ja: [
    { theme: "sentence", note: "Japanese order is subject, object, verb: the verb comes last. Small particles after a word show its role: は (wa) = the topic, を (o) = the object, に (ni) = to/at a time or place, で (de) = where something happens.", items: L(`
私は学生です|watashi wa gakusei desu|I am a student|は marks the topic; です ends a polite sentence
水を飲みます|mizu o nomimasu|I drink water|を marks the object; the verb comes last
学校に行きます|gakkō ni ikimasu|I go to school|に = to (a place)
家で勉強します|ie de benkyō shimasu|I study at home|で = where it happens
これは何ですか|kore wa nan desu ka|What is this?|か at the end makes a question
食べません|tabemasen|I don't eat|-ません = polite negative
`) },
    { theme: "endings", note: "Polite verbs end in -ます (now/future), -ました (past), -ません (not). One change of ending gives you the tense.", items: L(`
行きます|ikimasu|I go / will go|-ます
行きました|ikimashita|I went|-ました = past
行きません|ikimasen|I don't go|-ません = negative
見ます|mimasu|I see / watch|
食べました|tabemashita|I ate|
します|shimasu|I do|する (to do), very common
`) },
  ],
  ko: [
    { theme: "sentence", note: "Korean puts the verb last. Particles show roles: 은/는 = topic, 이/가 = subject, 을/를 = object. The polite everyday ending is -요 (-yo).", items: L(`
저는 학생이에요|jeoneun haksaengieyo|I am a student|는 = topic; 이에요 = am/is
물을 마셔요|mureul masyeoyo|I drink water|을 = object
학교에 가요|hakgyoe gayo|I go to school|에 = to
집에서 공부해요|jibeseo gongbuhaeyo|I study at home|에서 = where something happens
이게 뭐예요?|ige mwoyeyo?|What is this?|questions use the same ending with a rising tone
안 먹어요|an meogeoyo|I don't eat|안 before the verb = not
`) },
  ],
  zh: [
    { theme: "sentence", note: "Chinese verbs don't change: no endings for person or tense. Order is subject, verb, object. 了 (le) after a verb shows it happened; 吗 (ma) at the end makes a yes/no question; 不 (bù) before a verb = not.", items: L(`
我是学生|wǒ shì xuésheng|I am a student|是 = to be (for nouns)
我喝水|wǒ hē shuǐ|I drink water|subject, verb, object
我喝了水|wǒ hē le shuǐ|I drank water|了 = it happened
你喝水吗？|nǐ hē shuǐ ma?|Do you drink water?|吗 makes a question
我不喝|wǒ bù hē|I don't drink|不 = not
我很高|wǒ hěn gāo|I am tall|adjectives take 很, not 是
`) },
  ],
  ru: [
    { theme: "present", note: "Russian verbs change for the person. Many verbs ending in -ать: -ю, -ешь, -ет, -ем, -ете, -ют. In the present tense there's no verb 'to be': Я студент = I (am a) student.", items: L(`
я читаю|ya chitayu|I read|читать: -ю
ты читаешь|ty chitayesh|you read|-ешь
он читает|on chitayet|he reads|-ет
мы читаем|my chitayem|we read|-ем
они читают|oni chitayut|they read|-ют
Я студент|ya student|I am a student|no "am" in the present
Я не понимаю|ya ne ponimayu|I don't understand|не before the verb
Ты говоришь по-английски?|ty govorish po-angliyski?|Do you speak English?|questions: just raise the tone
`) },
    { theme: "basics", note: "Nouns have a gender, mostly visible from the ending: consonant = masculine, -а/-я = feminine, -о/-е = neuter. There are no words for 'the' or 'a'. Words also change ending for their role in the sentence (cases); start with the basic form and learn cases step by step.", items: L(`
дом|dom|house|masculine (consonant)
мама|mama|mum|feminine (-а)
окно|okno|window|neuter (-о)
мой брат|moy brat|my brother|мой for masculine
моя сестра|moya sestra|my sister|моя for feminine
Это книга|eto kniga|This is a book|это = this is
`) },
  ],
};

// ---- Russian: the Cyrillic alphabet (letter, sound) and the first 100 words ----
export const RU_ALPHABET = L(`
А|a|a as in "father"
О|o|o as in "more" (sounds like a when not stressed)
У|u|oo as in "food"
Э|e|e as in "met"
Ы|y|a short "i" made further back
И|i|ee as in "see"
Е|ye|ye as in "yes"
Ё|yo|yo as in "yogurt"
Ю|yu|you
Я|ya|ya as in "yard"
Б|b|b
В|v|v
Г|g|g as in "go"
Д|d|d
Ж|zh|s as in "pleasure"
З|z|z
К|k|k
Л|l|l
М|m|m
Н|n|n
П|p|p
Р|r|rolled r
С|s|s
Т|t|t
Ф|f|f
Х|kh|ch as in Dutch "acht"
Ц|ts|ts as in "cats"
Ч|ch|ch as in "chair"
Ш|sh|sh as in "shop"
Щ|shch|a long, soft sh
Й|y|y as in "boy"
Ь|(soft)|soft sign: softens the letter before it
Ъ|(hard)|hard sign: a tiny pause
`);
export const RU_ALPHABET_SETS = [[0, 10], [10, 20], [20, 27], [27, 33]];

export const RU_WORDS = L(`
один|odin|one
два|dva|two
три|tri|three
четыре|chetyre|four
пять|pyat|five
шесть|shest|six
семь|sem|seven
восемь|vosem|eight
девять|devyat|nine
десять|desyat|ten
я|ya|I
ты|ty|you (informal)
он|on|he
она|ona|she
мы|my|we
мама|mama|mum
папа|papa|dad
брат|brat|brother
сестра|sestra|sister
друг|drug|friend
день|den|day
ночь|noch|night
утро|utro|morning
вечер|vecher|evening
сегодня|segodnya|today
завтра|zavtra|tomorrow
вчера|vchera|yesterday
сейчас|seychas|now
неделя|nedelya|week
год|god|year
вода|voda|water
хлеб|khleb|bread
чай|chay|tea
кофе|kofe|coffee
молоко|moloko|milk
яблоко|yabloko|apple
суп|sup|soup
мясо|myaso|meat
рыба|ryba|fish
сыр|syr|cheese
дом|dom|house, home
школа|shkola|school
город|gorod|city
улица|ulitsa|street
магазин|magazin|shop
машина|mashina|car
книга|kniga|book
телефон|telefon|phone
стол|stol|table
дверь|dver|door
солнце|solntse|sun
небо|nebo|sky
море|more|sea
дерево|derevo|tree
снег|sneg|snow
голова|golova|head
рука|ruka|hand, arm
нога|noga|leg, foot
глаз|glaz|eye
сердце|serdtse|heart
быть|byt|to be
иметь|imet|to have
делать|delat|to do, make
идти|idti|to go (on foot)
говорить|govorit|to speak
читать|chitat|to read
писать|pisat|to write
есть|yest|to eat
пить|pit|to drink
спать|spat|to sleep
знать|znat|to know
хотеть|khotet|to want
любить|lyubit|to love
видеть|videt|to see
учить|uchit|to learn, teach
большой|bolshoy|big
маленький|malenkiy|small
хороший|khoroshiy|good
плохой|plokhoy|bad
новый|novyy|new
старый|staryy|old
красивый|krasivyy|beautiful
быстрый|bystryy|fast
холодный|kholodnyy|cold
горячий|goryachiy|hot
да|da|yes
нет|net|no
и|i|and
но|no|but
или|ili|or
что|chto|what
кто|kto|who
где|gde|where
когда|kogda|when
почему|pochemu|why
здесь|zdes|here
там|tam|there
очень|ochen|very
тоже|tozhe|also
не|ne|not
`);

// ---- Programming (Python): code on the front, what it does or prints on the back ----
export const PY_SETS = [
  { theme: "basics", note: "Python runs your lines top to bottom. print() shows something on the screen. A variable is a name for a value: x = 5 stores 5 under the name x. Text goes in quotes (a string); numbers don't.", items: L(`
print("Hi")||Shows: Hi|print() writes to the screen
x = 5||Stores 5 in the variable x|= means "store", not "equals"
print(x + 2)||Shows: 7|uses the value stored in x
name = "Mia"||Stores the text Mia|text (a string) goes in quotes
print("Hi " + name)||Shows: Hi Mia|+ joins strings
print(7 / 2)||Shows: 3.5|/ always gives a decimal
print(7 // 2)||Shows: 3|// divides and drops the decimals
print(7 % 2)||Shows: 1|% gives the remainder
`) },
  { theme: "logic", note: "if runs a block only when a condition is True. The block is the indented lines below it. == compares (is it equal?), = stores. elif and else catch the other cases.", items: L(`
5 > 3||True|comparisons give True or False
5 == 5||True|== asks "is it equal?"
5 != 4||True|!= means "not equal"
if age >= 18:||Runs the indented lines only if age is 18 or more|the colon starts a block
else:||Runs when the if was False|
x > 0 and x < 10||True if x is between 1 and 9|and: both must be true
x < 0 or x > 10||True if x is outside 0–10|or: one is enough
not True||False|not flips it
`) },
  { theme: "loops", note: "A loop repeats a block. for goes through every item (or a range of numbers); while repeats as long as a condition stays True. range(3) gives 0, 1, 2: it starts at 0 and stops before 3.", items: L(`
for i in range(3): print(i)||Shows 0, 1, 2|range stops before the end
for i in range(1, 4): print(i)||Shows 1, 2, 3|start at 1, stop before 4
for c in "hey": print(c)||Shows h, e, y|loops over letters
while n > 0: n = n - 1||Counts n down to 0|stops when the condition is False
break||Leaves the loop right away|
continue||Skips to the next round of the loop|
total = 0\\nfor n in [1, 2, 3]: total += n||total becomes 6|+= adds to what's there
`) },
  { theme: "lists", note: "A list holds several values in order: [1, 2, 3]. Positions start at 0. A dict stores pairs: a key and its value, like a word and its meaning.", items: L(`
nums = [4, 8, 15]||A list of three numbers|square brackets
nums[0]||4|the first item is at position 0
nums[-1]||15|-1 is the last item
nums.append(16)||Adds 16 to the end|
len(nums)||How many items: 4 (after the append)|len works on strings too
ages = {"Mia": 16}||A dict: Mia → 16|curly brackets, key: value
ages["Mia"]||16|look up by key
"Mia" in ages||True|in checks if a key exists
`) },
  { theme: "functions", note: "A function is a named block you can run again and again. def defines it, the names in brackets are its inputs (parameters), and return gives a value back.", items: L(`
def double(n):\\n    return n * 2||Defines a function that doubles a number|def + name + inputs + colon
double(4)||8|calling the function
def hi(name="you"):||An input with a default value|hi() uses "you"
return||Sends a value back and ends the function|
input("Name? ")||Asks the user to type something|it always gives back a string
int("42")||42 as a number|turns text into a whole number
str(42)||"42" as text|turns a number into text
`) },
];
