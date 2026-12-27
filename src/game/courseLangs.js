// More language courses (Dec 27, Edward: "add more languages like Swedish"): Swedish, Norwegian, Danish, Dutch,
// Polish, Turkish, Greek and Arabic (both with their alphabet first), and a Latin course for school.
// The same shape as the other languages (game/courses.js): 100 words in the nine themes (numbers 10, people 10,
// time 10, food 10, places 10, nature 10, verbs 15, describing 10, little words 15), 30 phrases (greetings,
// getting around, about you) and two grammar sets. Lines are "front | reading (or empty) | meaning | note".
// Only add words at the end of a theme's block if you must: progress is by set id and card id.
const L = (s) => s.trim().split("\n").map((l) => l.split("|").map((x) => x.trim()));

const SV = {
  words: L(`
ett||one
två||two
tre||three
fyra||four
fem||five
sex||six
sju||seven
åtta||eight
nio||nine
tio||ten
jag||I
du||you
en människa||person
en vän||friend
en familj||family
en pappa||father, dad
en mamma||mother, mum
en bror||brother
en lärare||teacher
en student||student
nu||now
i dag||today
i morgon||tomorrow
i går||yesterday
en morgon||morning
mitt på dagen||noon, midday
en natt||night
tid||time
en helg||weekend
varje dag||every day
vatten||water
te||tea
mat||food, meal
bröd||bread
fisk||fish
kött||meat
grönsaker||vegetables
ett ägg||egg
frukt||fruit
kaffe||coffee
ett hus||house
en skola||school
en affär||shop
en station||station
en bil||car
ett tåg||train
en bok||book
en väska||bag
en telefon||phone
ett rum||room
en hand||hand
ett öga||eye
en fot||foot
ett huvud||head
en mun||mouth
ett berg||mountain
en flod||river
ett hav||sea
en himmel||sky
regn||rain
äta||to eat
dricka||to drink
gå||to go, to walk
komma||to come
se||to see
lyssna||to listen
prata||to speak, to talk
läsa||to read
skriva||to write
sova||to sleep
vakna||to wake up
göra||to do, to make
förstå||to understand
köpa||to buy
vänta||to wait
stor||big
liten||small
ny||new
gammal||old
dyr||expensive
billig||cheap
bra||good
dålig||bad
varm||warm, hot
kall||cold
ja||yes
nej||no
det här||this
det där||that
där||there
var||where
vad||what
vem||who
när||when
hur||how
här||here
lite||a little
mycket||a lot, much
väldigt||very
igen||again
`),
  phrases: L(`
Hej||Hello
God morgon||Good morning
God kväll||Good evening
Hur är det?||How's it going?
Bra, tack||Good, thanks
Snälla||Please (when you ask for something)
Tack så mycket||Thank you very much
Ursäkta||Excuse me / sorry
Hej då||Bye
Vi ses senare||See you later
Var är toaletten?||Where is the toilet?
Vad kostar det?||How much is it?
Jag vill ha den här||I'd like this one
Kan jag få notan?||Can I have the bill?
Jag förstår inte||I don't understand
Pratar du engelska?||Do you speak English?
Lite långsammare, tack||A bit slower, please
Hur säger man...?||How do you say...?
Till vänster||To the left
Till höger||To the right
Jag heter Alex||My name is Alex
Vad heter du?||What's your name?
Jag är tjugo år||I am twenty years old
Jag kommer från Nederländerna||I come from the Netherlands
Jag bor i Amsterdam||I live in Amsterdam
Jag gillar att träna||I like working out
Jag är trött||I'm tired
Jag är hungrig||I'm hungry
Jag lär mig svenska||I'm learning Swedish
Trevligt att träffas||Nice to meet you
`),
  grammar: [
    { theme: "present", note: "Verbs don't change with the person: jag pratar, du pratar, hon pratar, vi pratar. The present ends in -r (prata → pratar, läsa → läser). In a statement the verb comes second.", items: L(`
jag pratar||I speak|prata → pratar
du pratar||you speak|the same for everyone
vi pratar||we speak|the same again
jag läser||I read|läsa → läser
jag är||I am|vara (to be)
jag har||I have|ha (to have)
I dag spelar jag fotboll||Today I play football|verb second: it jumps before jag
Jag pratar inte svenska||I don't speak Swedish|inte after the verb
`) },
    { theme: "basics", note: "Two kinds of nouns: en-words and ett-words. 'The' goes on the end: en bil → bilen, ett hus → huset. Plurals vary (-ar, -er, -or or nothing).", items: L(`
en bil||a car|en-word
bilen||the car|-en on the end
ett hus||a house|ett-word
huset||the house|-et on the end
två bilar||two cars|plural -ar
Pratar du engelska?||Do you speak English?|questions: verb first
`) },
  ],
};

const NB = {
  words: L(`
en||one
to||two
tre||three
fire||four
fem||five
seks||six
sju||seven
åtte||eight
ni||nine
ti||ten
jeg||I
du||you
et menneske||person
en venn||friend
en familie||family
en far||father
en mor||mother
en bror||brother
en lærer||teacher
en student||student
nå||now
i dag||today
i morgen||tomorrow
i går||yesterday
en morgen||morning
midt på dagen||noon, midday
en natt||night
tid||time
en helg||weekend
hver dag||every day
vann||water
te||tea
mat||food, meal
brød||bread
fisk||fish
kjøtt||meat
grønnsaker||vegetables
et egg||egg
frukt||fruit
kaffe||coffee
et hus||house
en skole||school
en butikk||shop
en stasjon||station
en bil||car
et tog||train
en bok||book
en veske||bag
en telefon||phone
et rom||room
en hånd||hand
et øye||eye
en fot||foot
et hode||head
en munn||mouth
et fjell||mountain
en elv||river
et hav||sea
en himmel||sky
regn||rain
spise||to eat
drikke||to drink
gå||to go, to walk
komme||to come
se||to see
lytte||to listen
snakke||to speak, to talk
lese||to read
skrive||to write
sove||to sleep
våkne||to wake up
gjøre||to do, to make
forstå||to understand
kjøpe||to buy
vente||to wait
stor||big
liten||small
ny||new
gammel||old
dyr||expensive
billig||cheap
god||good
dårlig||bad
varm||warm, hot
kald||cold
ja||yes
nei||no
dette||this
det||that, it
der||there
hvor||where
hva||what
hvem||who
når||when
hvordan||how
her||here
litt||a little
mye||a lot, much
veldig||very
igjen||again
`),
  phrases: L(`
Hei||Hello
God morgen||Good morning
God kveld||Good evening
Hvordan går det?||How's it going?
Bra, takk||Good, thanks
Vær så snill||Please
Tusen takk||Thank you very much (a thousand thanks)
Unnskyld||Excuse me / sorry
Ha det||Bye
Vi ses senere||See you later
Hvor er toalettet?||Where is the toilet?
Hva koster det?||How much is it?
Jeg vil gjerne ha denne||I'd like this one
Kan jeg få regningen?||Can I have the bill?
Jeg forstår ikke||I don't understand
Snakker du engelsk?||Do you speak English?
Litt saktere, takk||A bit slower, please
Hvordan sier man...?||How do you say...?
Til venstre||To the left
Til høyre||To the right
Jeg heter Alex||My name is Alex
Hva heter du?||What's your name?
Jeg er tjue år||I am twenty years old
Jeg kommer fra Nederland||I come from the Netherlands
Jeg bor i Amsterdam||I live in Amsterdam
Jeg liker å trene||I like working out
Jeg er trøtt||I'm tired
Jeg er sulten||I'm hungry
Jeg lærer norsk||I'm learning Norwegian
Hyggelig å møte deg||Nice to meet you
`),
  grammar: [
    { theme: "present", note: "The present ends in -r and is the same for every person: jeg snakker, du snakker, vi snakker. In a statement the verb comes second.", items: L(`
jeg snakker||I speak|snakke → snakker
du snakker||you speak|the same for everyone
vi snakker||we speak|the same again
jeg leser||I read|lese → leser
jeg er||I am|være (to be)
jeg har||I have|ha (to have)
I dag spiller jeg fotball||Today I play football|verb second
Jeg snakker ikke norsk||I don't speak Norwegian|ikke after the verb
`) },
    { theme: "basics", note: "Nouns are en-words or et-words (and some ei-words). 'The' goes on the end: en bil → bilen, et hus → huset.", items: L(`
en bil||a car|en-word
bilen||the car|-en on the end
et hus||a house|et-word
huset||the house|-et on the end
to biler||two cars|plural -er
Snakker du engelsk?||Do you speak English?|questions: verb first
`) },
  ],
};

const DA = {
  words: L(`
en||one
to||two
tre||three
fire||four
fem||five
seks||six
syv||seven
otte||eight
ni||nine
ti||ten
jeg||I
du||you
et menneske||person
en ven||friend
en familie||family
en far||father
en mor||mother
en bror||brother
en lærer||teacher
en studerende||student
nu||now
i dag||today
i morgen||tomorrow
i går||yesterday
en morgen||morning
midt på dagen||noon, midday
en nat||night
tid||time
en weekend||weekend
hver dag||every day
vand||water
te||tea
mad||food, meal
brød||bread
fisk||fish
kød||meat
grøntsager||vegetables
et æg||egg
frugt||fruit
kaffe||coffee
et hus||house
en skole||school
en butik||shop
en station||station
en bil||car
et tog||train
en bog||book
en taske||bag
en telefon||phone
et værelse||room
en hånd||hand
et øje||eye
en fod||foot
et hoved||head
en mund||mouth
et bjerg||mountain
en flod||river
et hav||sea
en himmel||sky
regn||rain
spise||to eat
drikke||to drink
gå||to go, to walk
komme||to come
se||to see
lytte||to listen
tale||to speak
læse||to read
skrive||to write
sove||to sleep
vågne||to wake up
gøre||to do, to make
forstå||to understand
købe||to buy
vente||to wait
stor||big
lille||small
ny||new
gammel||old
dyr||expensive
billig||cheap
god||good
dårlig||bad
varm||warm, hot
kold||cold
ja||yes
nej||no
dette||this
det||that, it
der||there
hvor||where
hvad||what
hvem||who
hvornår||when
hvordan||how
her||here
lidt||a little
mange||many, a lot
meget||very, much
igen||again
`),
  phrases: L(`
Hej||Hello
Godmorgen||Good morning
Godaften||Good evening
Hvordan går det?||How's it going?
Godt, tak||Good, thanks
Vær så venlig||Please (formal; Danes often just say tak)
Mange tak||Thank you very much
Undskyld||Excuse me / sorry
Hej hej||Bye
Vi ses senere||See you later
Hvor er toilettet?||Where is the toilet?
Hvad koster det?||How much is it?
Jeg vil gerne have den her||I'd like this one
Må jeg bede om regningen?||May I have the bill?
Jeg forstår ikke||I don't understand
Taler du engelsk?||Do you speak English?
Lidt langsommere, tak||A bit slower, please
Hvordan siger man...?||How do you say...?
Til venstre||To the left
Til højre||To the right
Jeg hedder Alex||My name is Alex
Hvad hedder du?||What's your name?
Jeg er tyve år||I am twenty years old
Jeg kommer fra Holland||I come from the Netherlands
Jeg bor i Amsterdam||I live in Amsterdam
Jeg kan godt lide at træne||I like working out
Jeg er træt||I'm tired
Jeg er sulten||I'm hungry
Jeg lærer dansk||I'm learning Danish
Hyggeligt at møde dig||Nice to meet you
`),
  grammar: [
    { theme: "present", note: "The present ends in -r and is the same for every person: jeg taler, du taler, vi taler. The verb is second in a statement. Danish spelling and sound drift apart: listen a lot.", items: L(`
jeg taler||I speak|tale → taler
du taler||you speak|the same for everyone
vi taler||we speak|the same again
jeg læser||I read|læse → læser
jeg er||I am|være (to be)
jeg har||I have|have (to have)
I dag spiller jeg fodbold||Today I play football|verb second
Jeg taler ikke dansk||I don't speak Danish|ikke after the verb
`) },
    { theme: "basics", note: "Nouns are en-words or et-words. 'The' goes on the end: en bil → bilen, et hus → huset. Plurals often take -er or -e.", items: L(`
en bil||a car|en-word
bilen||the car|-en on the end
et hus||a house|et-word
huset||the house|-et on the end
to biler||two cars|plural -er
Taler du engelsk?||Do you speak English?|questions: verb first
`) },
  ],
};

const NL = {
  words: L(`
één||one
twee||two
drie||three
vier||four
vijf||five
zes||six
zeven||seven
acht||eight
negen||nine
tien||ten
ik||I
jij||you
de mens||person
de vriend||friend
de familie||family
de vader||father
de moeder||mother
de broer||brother
de leraar||teacher
de student||student
nu||now
vandaag||today
morgen||tomorrow
gisteren||yesterday
de ochtend||morning
het middaguur||noon
de nacht||night
de tijd||time
het weekend||weekend
elke dag||every day
het water||water
de thee||tea
het eten||food, meal
het brood||bread
de vis||fish
het vlees||meat
de groente||vegetables
het ei||egg
het fruit||fruit
de koffie||coffee
het huis||house
de school||school
de winkel||shop
het station||station
de auto||car
de trein||train
het boek||book
de tas||bag
de telefoon||phone
de kamer||room
de hand||hand
het oog||eye
de voet||foot
het hoofd||head
de mond||mouth
de berg||mountain
de rivier||river
de zee||sea
de lucht||sky, air
de regen||rain
eten||to eat
drinken||to drink
gaan||to go
komen||to come
zien||to see
luisteren||to listen
spreken||to speak
lezen||to read
schrijven||to write
slapen||to sleep
wakker worden||to wake up
doen||to do
begrijpen||to understand
kopen||to buy
wachten||to wait
groot||big
klein||small
nieuw||new
oud||old
duur||expensive
goedkoop||cheap
goed||good
slecht||bad
heet||hot
koud||cold
ja||yes
nee||no
dit||this
dat||that
daar||there
waar||where
wat||what
wie||who
wanneer||when
hoe||how
hier||here
een beetje||a little
veel||a lot
heel||very
weer||again (and: the weather)
`),
  phrases: L(`
Hallo||Hello
Goedemorgen||Good morning
Goedenavond||Good evening
Hoe gaat het?||How's it going?
Goed, dank je||Good, thanks
Alsjeblieft||Please / here you are
Dank je wel||Thank you very much
Sorry||Sorry / excuse me
Doei||Bye (informal)
Tot straks||See you later
Waar is de wc?||Where is the toilet?
Hoeveel kost het?||How much is it?
Ik wil graag deze||I'd like this one
Mag ik de rekening?||Can I have the bill?
Ik begrijp het niet||I don't understand
Spreek je Engels?||Do you speak English?
Iets langzamer, alsjeblieft||A bit slower, please
Hoe zeg je...?||How do you say...?
Naar links||To the left
Naar rechts||To the right
Ik heet Alex||My name is Alex
Hoe heet je?||What's your name?
Ik ben twintig jaar||I am twenty years old
Ik kom uit Zweden||I come from Sweden
Ik woon in Amsterdam||I live in Amsterdam
Ik sport graag||I like doing sport
Ik ben moe||I'm tired
Ik heb honger||I'm hungry
Ik leer Nederlands||I'm learning Dutch
Leuk je te ontmoeten||Nice to meet you
`),
  grammar: [
    { theme: "present", note: "Take the stem (spelen → speel): ik speel, jij speelt, hij speelt, wij spelen. When jij comes after the verb, the t goes: speel jij? Zijn (to be) and hebben (to have) are irregular. The verb is second in a statement.", items: L(`
ik speel||I play|the stem
jij speelt||you play|stem + t
hij speelt||he plays|stem + t
wij spelen||we play|the whole verb
ik ben||I am|zijn (to be)
ik heb||I have|hebben (to have)
Speel jij?||Do you play?|jij after the verb: no t
Vandaag speel ik voetbal||Today I play football|verb second
`) },
    { theme: "basics", note: "Two words for 'the': de (most words and every plural) and het (about a quarter, and every word ending in -je). Learn each noun with its article. Niet comes after the verb or at the end.", items: L(`
de tafel||the table|de-word
het huis||the house|het-word
het meisje||the girl|-je: always het
de huizen||the houses|plural: always de
Ik speel niet||I don't play|niet
Spreek je Engels?||Do you speak English?|questions: verb first
`) },
  ],
};

const PL = {
  words: L(`
jeden||one
dwa||two
trzy||three
cztery||four
pięć||five
sześć||six
siedem||seven
osiem||eight
dziewięć||nine
dziesięć||ten
ja||I
ty||you
człowiek||person
przyjaciel||friend
rodzina||family
ojciec||father
matka||mother
brat||brother
nauczyciel||teacher
student||student
teraz||now
dzisiaj||today
jutro||tomorrow
wczoraj||yesterday
rano||(in the) morning
południe||noon
noc||night
czas||time
weekend||weekend
codziennie||every day
woda||water
herbata||tea
jedzenie||food
chleb||bread
ryba||fish
mięso||meat
warzywa||vegetables
jajko||egg
owoce||fruit
kawa||coffee
dom||house, home
szkoła||school
sklep||shop
dworzec||station
samochód||car
pociąg||train
książka||book
torba||bag
telefon||phone
pokój||room
ręka||hand
oko||eye
stopa||foot
głowa||head
usta||mouth
góra||mountain
rzeka||river
morze||sea
niebo||sky
deszcz||rain
jeść||to eat
pić||to drink
iść||to go (on foot)
przyjść||to come
widzieć||to see
słuchać||to listen
mówić||to speak
czytać||to read
pisać||to write
spać||to sleep
obudzić się||to wake up
robić||to do, to make
rozumieć||to understand
kupować||to buy
czekać||to wait
duży||big
mały||small
nowy||new
stary||old
drogi||expensive
tani||cheap
dobry||good
zły||bad
gorący||hot
zimny||cold
tak||yes
nie||no
to||this, it
tamto||that
tam||there
gdzie||where
co||what
kto||who
kiedy||when
jak||how
tutaj||here
trochę||a little
dużo||a lot
bardzo||very
znowu||again
`),
  phrases: L(`
Cześć||Hi / bye (informal)
Dzień dobry||Good morning / hello (polite)
Dobry wieczór||Good evening
Jak się masz?||How are you?
Dobrze, dziękuję||Fine, thanks
Proszę||Please / here you are
Dziękuję bardzo||Thank you very much
Przepraszam||Excuse me / sorry
Do widzenia||Goodbye
Do zobaczenia||See you
Gdzie jest toaleta?||Where is the toilet?
Ile to kosztuje?||How much is it?
Poproszę to||I'd like this, please
Poproszę rachunek||The bill, please
Nie rozumiem||I don't understand
Czy mówisz po angielsku?||Do you speak English?
Wolniej, proszę||Slower, please
Jak się mówi...?||How do you say...?
W lewo||To the left
W prawo||To the right
Mam na imię Alex||My name is Alex
Jak masz na imię?||What's your name?
Mam dwadzieścia lat||I am twenty years old
Jestem z Holandii||I'm from the Netherlands
Mieszkam w Amsterdamie||I live in Amsterdam
Lubię sport||I like sport
Jestem zmęczony||I'm tired (zmęczona for a woman)
Jestem głodny||I'm hungry (głodna for a woman)
Uczę się polskiego||I'm learning Polish
Miło mi||Nice to meet you
`),
  grammar: [
    { theme: "present", note: "Verbs change for each person. Many go like czytać: czytam, czytasz, czyta, czytamy, czytacie, czytają. You usually leave out ja and ty: the ending already says who. Być (to be) is irregular.", items: L(`
czytam||I read|-am
czytasz||you read|-asz
czyta||he/she reads|-a
czytamy||we read|-amy
jestem||I am|być (to be)
jesteś||you are|być
mam||I have|mieć (to have)
Nie czytam||I don't read|nie before the verb
`) },
    { theme: "basics", note: "No words for 'a' or 'the', and three genders: masculine nouns usually end in a consonant (dom), feminine in -a (książka), neuter in -o or -e (okno, morze). Endings change with the case: that comes next.", items: L(`
dom||house|masculine
książka||book|feminine
okno||window|neuter
duży dom||a big house|-y with a masculine word
duża książka||a big book|-a with a feminine word
Czy mówisz po angielsku?||Do you speak English?|czy starts a yes/no question
`) },
  ],
};

const TR = {
  words: L(`
bir||one
iki||two
üç||three
dört||four
beş||five
altı||six
yedi||seven
sekiz||eight
dokuz||nine
on||ten
ben||I
sen||you
insan||person
arkadaş||friend
aile||family
baba||father
anne||mother
erkek kardeş||brother
öğretmen||teacher
öğrenci||student
şimdi||now
bugün||today
yarın||tomorrow
dün||yesterday
sabah||morning
öğle||noon
gece||night
zaman||time
hafta sonu||weekend
her gün||every day
su||water
çay||tea
yiyecek||food
ekmek||bread
balık||fish
et||meat
sebze||vegetables
yumurta||egg
meyve||fruit
kahve||coffee
ev||house, home
okul||school
dükkan||shop
istasyon||station
araba||car
tren||train
kitap||book
çanta||bag
telefon||phone
oda||room
el||hand
göz||eye
ayak||foot
baş||head
ağız||mouth
dağ||mountain
nehir||river
deniz||sea
gökyüzü||sky
yağmur||rain
yemek||to eat
içmek||to drink
gitmek||to go
gelmek||to come
görmek||to see
dinlemek||to listen
konuşmak||to speak
okumak||to read
yazmak||to write
uyumak||to sleep
uyanmak||to wake up
yapmak||to do, to make
anlamak||to understand
satın almak||to buy
beklemek||to wait
büyük||big
küçük||small
yeni||new
eski||old (things)
pahalı||expensive
ucuz||cheap
iyi||good
kötü||bad
sıcak||hot
soğuk||cold
evet||yes
hayır||no
bu||this
o||that
orada||there
nerede||where
ne||what
kim||who
ne zaman||when
nasıl||how
burada||here
biraz||a little
bir sürü||a lot
çok||very, much
tekrar||again
`),
  phrases: L(`
Merhaba||Hello
Günaydın||Good morning
İyi akşamlar||Good evening
Nasılsın?||How are you?
İyiyim, teşekkürler||I'm fine, thanks
Lütfen||Please
Çok teşekkür ederim||Thank you very much
Pardon||Excuse me
Hoşça kal||Bye (said by the one who leaves)
Görüşürüz||See you
Tuvalet nerede?||Where is the toilet?
Bu ne kadar?||How much is this?
Bunu istiyorum||I want this
Hesap, lütfen||The bill, please
Anlamıyorum||I don't understand
İngilizce biliyor musun?||Do you speak English?
Daha yavaş, lütfen||Slower, please
... nasıl denir?||How do you say ...?
Sola||To the left
Sağa||To the right
Benim adım Alex||My name is Alex
Senin adın ne?||What's your name?
Yirmi yaşındayım||I am twenty years old
Hollandalıyım||I'm from the Netherlands
Amsterdam'da yaşıyorum||I live in Amsterdam
Spor yapmayı seviyorum||I like doing sport
Yorgunum||I'm tired
Açım||I'm hungry
Türkçe öğreniyorum||I'm learning Turkish
Memnun oldum||Nice to meet you
`),
  grammar: [
    { theme: "present", note: "Turkish glues endings onto words. Right now: -iyor plus who: geliyorum (I'm coming), geliyorsun, geliyor, geliyoruz. Vowels change to match the word (vowel harmony): okuyorum.", items: L(`
geliyorum||I'm coming|-iyorum: I
geliyorsun||you're coming|-iyorsun: you
geliyor||he/she is coming|-iyor
geliyoruz||we're coming|-iyoruz: we
okuyorum||I'm reading|after o or u: -uyorum
gelmiyorum||I'm not coming|-m- makes it negative
Yorgunum||I'm tired|-um: I am
Evdeyim||I'm at home|ev + de (at) + yim (I am)
`) },
    { theme: "basics", note: "No words for 'a' or 'the', and no genders. Plurals take -ler or -lar (vowel harmony again). Small endings do the work of words: ev-de = at home, ev-e = to home, ev-den = from home.", items: L(`
ev||house|no 'a' or 'the'
evler||houses|-ler
kitaplar||books|-lar after a, ı, o, u
evde||at home|-de: at, in
eve||(to) home|-e: to
evden||from home|-den: from
`) },
  ],
};

// Greek: the alphabet first (24 letters, lower case; the note gives the capital).
const EL_ALPHABET = L(`
α|a|Α · a as in "father"
β|v|Β · v (not b)
γ|g, y|Γ · a soft g from the throat; y before e and i sounds
δ|dh|Δ · th as in "this"
ε|e|Ε · e as in "met"
ζ|z|Ζ · z
η|i|Η · ee as in "see"
θ|th|Θ · th as in "think"
ι|i|Ι · ee as in "see"
κ|k|Κ · k
λ|l|Λ · l
μ|m|Μ · m
ν|n|Ν · n
ξ|ks|Ξ · ks as in "box"
ο|o|Ο · o as in "not"
π|p|Π · p
ρ|r|Ρ · a rolled r
σ|s|Σ · s (written ς at the end of a word)
τ|t|Τ · t
υ|i|Υ · ee as in "see"
φ|f|Φ · f
χ|ch|Χ · ch as in Scottish "loch"
ψ|ps|Ψ · ps
ω|o|Ω · o as in "not"
`);
const EL = {
  alphabet: EL_ALPHABET, alphabetSets: [[0, 8], [8, 16], [16, 24]],
  words: L(`
ένα|éna|one
δύο|dýo|two
τρία|tría|three
τέσσερα|téssera|four
πέντε|pénde|five
έξι|éxi|six
επτά|eftá|seven
οκτώ|októ|eight
εννέα|ennéa|nine
δέκα|déka|ten
εγώ|egó|I
εσύ|esý|you
ο άνθρωπος|o ánthropos|person
ο φίλος|o fílos|friend
η οικογένεια|i ikogénia|family
ο πατέρας|o patéras|father
η μητέρα|i mitéra|mother
ο αδελφός|o adelfós|brother
ο δάσκαλος|o dáskalos|teacher
ο φοιτητής|o fititís|student
τώρα|tóra|now
σήμερα|símera|today
αύριο|ávrio|tomorrow
χθες|chthes|yesterday
το πρωί|to proí|morning
το μεσημέρι|to mesiméri|noon
η νύχτα|i nýchta|night
ο χρόνος|o chrónos|time
το σαββατοκύριακο|to savvatokýriako|weekend
κάθε μέρα|káthe méra|every day
το νερό|to neró|water
το τσάι|to tsái|tea
το φαγητό|to fagitó|food, meal
το ψωμί|to psomí|bread
το ψάρι|to psári|fish
το κρέας|to kréas|meat
τα λαχανικά|ta lachaniká|vegetables
το αυγό|to avgó|egg
τα φρούτα|ta frúta|fruit
ο καφές|o kafés|coffee
το σπίτι|to spíti|house, home
το σχολείο|to scholío|school
το μαγαζί|to magazí|shop
ο σταθμός|o stathmós|station
το αυτοκίνητο|to aftokínito|car
το τρένο|to tréno|train
το βιβλίο|to vivlío|book
η τσάντα|i tsánda|bag
το τηλέφωνο|to tiléfono|phone
το δωμάτιο|to domátio|room
το χέρι|to chéri|hand
το μάτι|to máti|eye
το πόδι|to pódi|foot, leg
το κεφάλι|to kefáli|head
το στόμα|to stóma|mouth
το βουνό|to vunó|mountain
το ποτάμι|to potámi|river
η θάλασσα|i thálassa|sea
ο ουρανός|o uranós|sky
η βροχή|i vrochí|rain
τρώω|tróo|to eat (I eat)
πίνω|píno|to drink
πηγαίνω|pigéno|to go
έρχομαι|érchome|to come
βλέπω|vlépo|to see
ακούω|akúo|to listen, to hear
μιλάω|miláo|to speak
διαβάζω|diavázo|to read
γράφω|gráfo|to write
κοιμάμαι|kimáme|to sleep
ξυπνάω|xypnáo|to wake up
κάνω|káno|to do, to make
καταλαβαίνω|katalavéno|to understand
αγοράζω|agorázo|to buy
περιμένω|periméno|to wait
μεγάλος|megálos|big
μικρός|mikrós|small
καινούργιος|kenúrgios|new
παλιός|paliós|old
ακριβός|akrivós|expensive
φτηνός|ftinós|cheap
καλός|kalós|good
κακός|kakós|bad
ζεστός|zestós|hot, warm
κρύος|kríos|cold
ναι|ne|yes
όχι|óchi|no
αυτό|aftó|this
εκείνο|ekíno|that
εκεί|ekí|there
πού|pu|where
τι|ti|what
ποιος|pios|who
πότε|póte|when
πώς|pos|how
εδώ|edó|here
λίγο|lígo|a little
πολλά|pollá|a lot, many
πολύ|polý|very
πάλι|páli|again
`),
  phrases: L(`
Γεια σου|ya su|Hi / bye (informal)
Καλημέρα|kaliméra|Good morning
Καλησπέρα|kalispéra|Good evening
Τι κάνεις;|ti kánis?|How are you?
Καλά, ευχαριστώ|kalá, efcharistó|Fine, thanks
Παρακαλώ|parakaló|Please / you're welcome
Ευχαριστώ πολύ|efcharistó polý|Thank you very much
Συγγνώμη|signómi|Excuse me / sorry
Αντίο|adío|Goodbye
Τα λέμε|ta léme|See you
Πού είναι η τουαλέτα;|pu íne i tualéta?|Where is the toilet?
Πόσο κάνει;|póso káni?|How much is it?
Θα ήθελα αυτό|tha íthela aftó|I'd like this
Τον λογαριασμό, παρακαλώ|ton logariasmó, parakaló|The bill, please
Δεν καταλαβαίνω|den katalavéno|I don't understand
Μιλάς αγγλικά;|milás angliká?|Do you speak English?
Πιο αργά, παρακαλώ|pio argá, parakaló|Slower, please
Πώς λέγεται...;|pos légete...?|How do you say...?
Αριστερά|aristerá|Left
Δεξιά|dexiá|Right
Με λένε Άλεξ|me léne Alex|My name is Alex
Πώς σε λένε;|pos se léne?|What's your name?
Είμαι είκοσι χρονών|íme íkosi chronón|I am twenty years old
Είμαι από την Ολλανδία|íme apó tin Ollandía|I'm from the Netherlands
Μένω στο Άμστερνταμ|méno sto Ámsterdam|I live in Amsterdam
Μου αρέσει ο αθλητισμός|mu arési o athlitismós|I like sport
Είμαι κουρασμένος|íme kurasménos|I'm tired (κουρασμένη for a woman)
Πεινάω|pináo|I'm hungry
Μαθαίνω ελληνικά|mathéno eliniká|I'm learning Greek
Χάρηκα|chárika|Nice to meet you
`),
  grammar: [
    { theme: "present", note: "Greek verbs are listed in the 'I' form. Endings for most verbs: γράφω, γράφεις, γράφει, γράφουμε (I, you, he/she, we). You usually leave out εγώ and εσύ. Είμαι (I am) is irregular. The Greek question mark looks like ;", items: L(`
γράφω|gráfo|I write|-ω: I
γράφεις|gráfis|you write|-εις: you
γράφει|gráfi|he/she writes|-ει
γράφουμε|gráfume|we write|-ουμε: we
είμαι|íme|I am|irregular
έχω|écho|I have|like γράφω
Δεν γράφω|den gráfo|I don't write|δεν before the verb
Γράφεις;|gráfis?|Do you write?|questions: just the tone (and ;)
`) },
    { theme: "basics", note: "Three genders, each with its own 'the': ο (masculine), η (feminine), το (neuter); plurals οι, οι, τα. The accent mark shows the stressed syllable.", items: L(`
ο φίλος|o fílos|the friend|ο: masculine
η θάλασσα|i thálassa|the sea|η: feminine
το σπίτι|to spíti|the house|το: neuter
οι φίλοι|i fíli|the friends|plural οι
τα σπίτια|ta spítia|the houses|neuter plural τα
ένα σπίτι|éna spíti|a house|ένας, μία, ένα = a
`) },
  ],
};

// Arabic (Modern Standard): the 28 letters first. Written right to left; most letters join the next one and
// change shape a little. The reading is in Latin letters (ā ī ū = long vowels, ʿ = ʿayn).
const AR_ALPHABET = L(`
ا|a, ā|alif: a long a, or it carries a vowel
ب|b|bāʾ: b
ت|t|tāʾ: t
ث|th|thāʾ: th as in "think"
ج|j|jīm: j as in "jam"
ح|ḥ|ḥāʾ: a breathy h from deep in the throat
خ|kh|khāʾ: kh as in Scottish "loch"
د|d|dāl: d
ذ|dh|dhāl: th as in "this"
ر|r|rāʾ: a rolled r
ز|z|zāy: z
س|s|sīn: s
ش|sh|shīn: sh
ص|ṣ|ṣād: a heavy s
ض|ḍ|ḍād: a heavy d
ط|ṭ|ṭāʾ: a heavy t
ظ|ẓ|ẓāʾ: a heavy th as in "this"
ع|ʿ|ʿayn: a squeeze in the throat (no English sound)
غ|gh|ghayn: gh, like a French r
ف|f|fāʾ: f
ق|q|qāf: a k far back in the throat
ك|k|kāf: k
ل|l|lām: l
م|m|mīm: m
ن|n|nūn: n
ه|h|hāʾ: h
و|w, ū|wāw: w, or a long u
ي|y, ī|yāʾ: y, or a long i
`);
const AR = {
  alphabet: AR_ALPHABET, alphabetSets: [[0, 7], [7, 14], [14, 21], [21, 28]],
  words: L(`
واحد|wāḥid|one
اثنان|ithnān|two
ثلاثة|thalātha|three
أربعة|arbaʿa|four
خمسة|khamsa|five
ستة|sitta|six
سبعة|sabʿa|seven
ثمانية|thamāniya|eight
تسعة|tisʿa|nine
عشرة|ʿashara|ten
أنا|anā|I
أنتَ|anta|you (to a man; anti to a woman)
شخص|shakhṣ|person
صديق|ṣadīq|friend
عائلة|ʿāʾila|family
أب|ab|father
أم|umm|mother
أخ|akh|brother
مدرّس|mudarris|teacher
طالب|ṭālib|student
الآن|al-ān|now
اليوم|al-yawm|today
غداً|ghadan|tomorrow
أمس|ams|yesterday
صباح|ṣabāḥ|morning
ظهر|ẓuhr|noon
ليل|layl|night
وقت|waqt|time
عطلة نهاية الأسبوع|ʿuṭlat nihāyat al-usbūʿ|weekend
كل يوم|kull yawm|every day
ماء|māʾ|water
شاي|shāy|tea
طعام|ṭaʿām|food
خبز|khubz|bread
سمك|samak|fish
لحم|laḥm|meat
خضروات|khuḍrawāt|vegetables
بيضة|bayḍa|egg
فاكهة|fākiha|fruit
قهوة|qahwa|coffee
بيت|bayt|house, home
مدرسة|madrasa|school
متجر|matjar|shop
محطة|maḥaṭṭa|station
سيارة|sayyāra|car
قطار|qiṭār|train
كتاب|kitāb|book
حقيبة|ḥaqība|bag
هاتف|hātif|phone
غرفة|ghurfa|room
يد|yad|hand
عين|ʿayn|eye
قدم|qadam|foot
رأس|raʾs|head
فم|fam|mouth
جبل|jabal|mountain
نهر|nahr|river
بحر|baḥr|sea
سماء|samāʾ|sky
مطر|maṭar|rain
آكل|ākul|to eat (I eat)
أشرب|ashrab|to drink
أذهب|adhhab|to go
آتي|ātī|to come
أرى|arā|to see
أستمع|astamiʿ|to listen
أتكلم|atakallam|to speak
أقرأ|aqraʾ|to read
أكتب|aktub|to write
أنام|anām|to sleep
أستيقظ|astayqiẓ|to wake up
أعمل|aʿmal|to do, to make (also: to work)
أفهم|afham|to understand
أشتري|ashtarī|to buy
أنتظر|antaẓir|to wait
كبير|kabīr|big
صغير|ṣaghīr|small
جديد|jadīd|new
قديم|qadīm|old
غالٍ|ghālin|expensive
رخيص|rakhīṣ|cheap
جيد|jayyid|good
سيئ|sayyiʾ|bad
حار|ḥārr|hot
بارد|bārid|cold
نعم|naʿam|yes
لا|lā|no
هذا|hādhā|this
ذلك|dhālika|that
هناك|hunāka|there
أين|ayna|where
ماذا|mādhā|what
من|man|who
متى|matā|when
كيف|kayfa|how
هنا|hunā|here
قليلاً|qalīlan|a little
كثيراً|kathīran|a lot
جداً|jiddan|very
مرة أخرى|marra ukhrā|again
`),
  phrases: L(`
مرحباً|marḥaban|Hello
صباح الخير|ṣabāḥ al-khayr|Good morning
مساء الخير|masāʾ al-khayr|Good evening
كيف حالك؟|kayfa ḥāluk?|How are you?
بخير، شكراً|bi-khayr, shukran|Fine, thanks
من فضلك|min faḍlak|Please
شكراً جزيلاً|shukran jazīlan|Thank you very much
عفواً|ʿafwan|Excuse me / you're welcome
مع السلامة|maʿa as-salāma|Goodbye
إلى اللقاء|ilā al-liqāʾ|See you
أين الحمام؟|ayna al-ḥammām?|Where is the toilet?
بكم هذا؟|bikam hādhā?|How much is this?
أريد هذا|urīd hādhā|I want this
الحساب من فضلك|al-ḥisāb min faḍlak|The bill, please
لا أفهم|lā afham|I don't understand
هل تتكلم الإنجليزية؟|hal tatakallam al-injlīziyya?|Do you speak English?
ببطء من فضلك|bi-buṭʾ min faḍlak|Slowly, please
كيف تقول...؟|kayfa taqūl...?|How do you say...?
إلى اليسار|ilā al-yasār|To the left
إلى اليمين|ilā al-yamīn|To the right
اسمي أليكس|ismī Alex|My name is Alex
ما اسمك؟|mā ismuk?|What's your name?
عمري عشرون سنة|ʿumrī ʿishrūn sana|I am twenty years old
أنا من هولندا|anā min hūlandā|I'm from the Netherlands
أسكن في أمستردام|askun fī amstirdām|I live in Amsterdam
أحب الرياضة|uḥibb ar-riyāḍa|I like sport
أنا متعب|anā mutʿab|I'm tired
أنا جائع|anā jāʾiʿ|I'm hungry
أتعلم العربية|ataʿallam al-ʿarabiyya|I'm learning Arabic
تشرفنا|tasharrafnā|Nice to meet you
`),
  grammar: [
    { theme: "present", note: "Words grow from three-letter roots: k-t-b is about writing (kataba he wrote, kitāb book, maktab desk). The present puts a letter in front for who: a- (I), ta- (you), ya- (he), na- (we).", items: L(`
أكتب|aktub|I write|a-: I
تكتب|taktub|you write|ta-: you
يكتب|yaktub|he writes|ya-: he
نكتب|naktub|we write|na-: we
كتاب|kitāb|book|root k-t-b
مكتب|maktab|desk, office|root k-t-b
لا أكتب|lā aktub|I don't write|lā before the verb
هل تكتب؟|hal taktub?|Do you write?|hal starts a yes/no question
`) },
    { theme: "basics", note: "'The' is al- on the front of the word: kitāb (a book), al-kitāb (the book). Most feminine words end in -a (ة). There's no word for 'is' or 'am': anā ṭālib = I (am a) student.", items: L(`
الكتاب|al-kitāb|the book|al- = the
مدرسة|madrasa|a school|-a (ة): feminine
المدرسة|al-madrasa|the school|al- = the
أنا طالب|anā ṭālib|I'm a student|no word for 'am'
البيت كبير|al-bayt kabīr|The house is big|no word for 'is'
هذا كتاب|hādhā kitāb|This is a book|no word for 'a'
`) },
  ],
};

// Latin for school: nouns with their genitive and gender, verbs with their four principal parts, like the word
// lists at school. No 'tea' or 'train' in Rome, so those places hold Roman things. Phrases: greetings, the
// classroom, and famous sayings. No reading aloud (no phone voice speaks Latin).
const LA = {
  words: L(`
unus||one
duo||two
tres||three
quattuor||four
quinque||five
sex||six
septem||seven
octo||eight
novem||nine
decem||ten
ego||I
tu||you
homo, hominis m.||person, human being
amicus, -i m.||friend
familia, -ae f.||family, household
pater, patris m.||father
mater, matris f.||mother
frater, fratris m.||brother
magister, magistri m.||teacher
discipulus, -i m.||pupil, student
nunc||now
hodie||today
cras||tomorrow
heri||yesterday
mane||in the morning
meridies, -ei m.||noon, midday
nox, noctis f.||night
tempus, temporis n.||time
annus, -i m.||year
cotidie||every day
aqua, -ae f.||water
vinum, -i n.||wine
cibus, -i m.||food
panis, -is m.||bread
piscis, -is m.||fish
caro, carnis f.||meat
mel, mellis n.||honey
ovum, -i n.||egg
pomum, -i n.||fruit, apple
lac, lactis n.||milk
domus, -us f.||house, home
schola, -ae f.||school
taberna, -ae f.||shop, inn
via, -ae f.||road, way
navis, -is f.||ship
equus, -i m.||horse
liber, libri m.||book
urbs, urbis f.||city
templum, -i n.||temple
forum, -i n.||marketplace, forum
manus, -us f.||hand
oculus, -i m.||eye
pes, pedis m.||foot
caput, capitis n.||head
os, oris n.||mouth
mons, montis m.||mountain
flumen, fluminis n.||river
mare, maris n.||sea
caelum, -i n.||sky, heaven
pluvia, -ae f.||rain
edo, edere, edi, esum||to eat
bibo, bibere, bibi||to drink
eo, ire, ii, itum||to go
venio, venire, veni, ventum||to come
video, videre, vidi, visum||to see
audio, audire, audivi, auditum||to hear, to listen
dico, dicere, dixi, dictum||to say, to speak
lego, legere, legi, lectum||to read
scribo, scribere, scripsi, scriptum||to write
dormio, dormire, dormivi, dormitum||to sleep
surgo, surgere, surrexi, surrectum||to get up, to rise
facio, facere, feci, factum||to do, to make
intellego, intellegere, intellexi, intellectum||to understand
emo, emere, emi, emptum||to buy
exspecto, exspectare, exspectavi, exspectatum||to wait (for)
magnus, -a, -um||big, great
parvus, -a, -um||small
novus, -a, -um||new
vetus, veteris||old
carus, -a, -um||dear, expensive
vilis, -e||cheap
bonus, -a, -um||good
malus, -a, -um||bad
calidus, -a, -um||hot, warm
frigidus, -a, -um||cold
ita||yes, so
non||no, not
hic, haec, hoc||this
ille, illa, illud||that
ibi||there
ubi||where
quid||what
quis||who
quando||when
quomodo||how
hic||here
paulum||a little
multum||much, a lot
valde||very
iterum||again
`),
  phraseThemes: ["greet", "class", "sayings"],
  phrases: L(`
Salve||Hello (to one person)
Salvete||Hello (to more people)
Vale||Goodbye (to one person)
Valete||Goodbye (to more people)
Quid agis?||How are you?
Bene valeo||I'm well
Gratias tibi ago||Thank you
Quaeso||Please
Ignosce mihi||Forgive me, sorry
Ave||Hail, hi
Mihi nomen est Alex||My name is Alex
Quid tibi nomen est?||What's your name?
Quot annos natus es?||How old are you?
Non intellego||I don't understand
Loquerisne Latine?||Do you speak Latin?
Lente, quaeso||Slowly, please
Quid hoc est?||What is this?
Quid novi?||What's new?
Ubi est...?||Where is...?
Satis||Enough
Carpe diem||Seize the day (Horace)
Veni, vidi, vici||I came, I saw, I conquered (Caesar)
Errare humanum est||To err is human
Festina lente||Make haste slowly
Mens sana in corpore sano||A healthy mind in a healthy body (Juvenal)
Per aspera ad astra||Through hardships to the stars
Memento mori||Remember that you will die
Alea iacta est||The die is cast (Caesar)
Dum spiro, spero||While I breathe, I hope
Cogito, ergo sum||I think, therefore I am (Descartes)
`),
  grammar: [
    { theme: "present", note: "The ending says who: amo, amas, amat, amamus, amatis, amant (I, you, he/she, we, you all, they). So ego and tu are only used for stress. Esse (to be) is irregular: sum, es, est, sumus, estis, sunt.", items: L(`
amo||I love|-o: I
amas||you love|-s: you
amat||he/she loves|-t: he, she, it
amamus||we love|-mus: we
amant||they love|-nt: they
sum||I am|esse (to be)
est||he/she/it is|esse
sunt||they are|esse
`) },
    { theme: "cases", note: "Nouns change their ending for their job in the sentence (the case). Nominative = the subject, accusative = the object, genitive = 'of'. So word order is free: the endings tell you who does what.", items: L(`
rosa||the rose (subject)|1st declension, nominative
rosam||the rose (object)|accusative -am
rosae||of the rose / the roses|genitive, or nominative plural
amicus||the friend (subject)|2nd declension, nominative
amicum||the friend (object)|accusative -um
amici||of the friend / the friends|genitive, or nominative plural
Amicus rosam videt||The friend sees the rose|subject -us, object -am
Rosam amicus videt||The friend sees the rose|other order, same meaning
`) },
  ],
};

// The new courses: [course id = skill id, code (card ids), name, phone voice, data].
export const MORE_LANG_COURSES = [
  ["swedish", "sv", "Swedish", "sv-SE", SV],
  ["norwegian", "nb", "Norwegian", "nb-NO", NB],
  ["danish", "da", "Danish", "da-DK", DA],
  ["dutch", "nl", "Dutch", "nl-NL", NL],
  ["polish", "pl", "Polish", "pl-PL", PL],
  ["turkish", "tr", "Turkish", "tr-TR", TR],
  ["greek", "el", "Greek", "el-GR", EL],
  ["arabic", "ar", "Arabic", "ar-SA", AR],
  ["latin", "la", "Latin", "none", LA],
].map(([id, code, name, speech, data]) => ({ id, code, name, speech, ...data }));
