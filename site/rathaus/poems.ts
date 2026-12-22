/**
 * The poems the Rathaus page is set in: one in each language the font has an
 * inventory for, written for it, about a town hall at night. Between its
 * title and its lines, each uses every letter of its alphabet, so reading it
 * is proofreading the font (poems.test.ts holds them to that).
 */
export interface Poem {
  /** A BCP 47 tag, which also picks the regional Han forms. */
  language: string;
  name: string;
  /** The language's name in itself. */
  endonym: string;
  title: string;
  lines: string[];
  /** What it says, for a reader who does not read the language. */
  gloss: string;
  /** The letters it must use, in the alphabet's order, as they are listed. */
  alphabet: string;
}

const LATIN = "abcdefghijklmnopqrstuvwxyz";

export const POEMS: Poem[] = [
  {
    language: "en",
    name: "English",
    endonym: "English",
    title: "The night porter",
    lines: [
      "The clock has struck, the quorum’s gone,",
      "the mayor’s wax seal is dry.",
      "A porter zips his jacket on",
      "and bids the lamps goodbye.",
      "",
      "He checks the box of lost left gloves,",
      "the maps, the quiet hall,",
      "and every form that someone loves",
      "enough to file at all.",
    ],
    gloss: "The porter makes a last round before he leaves.",
    alphabet: LATIN,
  },
  {
    language: "de",
    name: "German",
    endonym: "Deutsch",
    title: "Symphonie für einen Pförtner",
    lines: [
      "Im Rathaus brennt noch spät ein Licht,",
      "der Pförtner übt Trompete.",
      "Das Echo kennt die Noten nicht",
      "und stört die leeren Räte.",
      "",
      "Quer durch den Flur, vorbei am Text",
      "vom Jahr der großen Fluten,",
      "zieht leis ein Ton, der weiterwächst",
      "um zwei, drei gute Minuten.",
    ],
    gloss: "The porter practises the trumpet in the empty council rooms.",
    alphabet: LATIN + "äöüß",
  },
  {
    language: "es",
    name: "Spanish",
    endonym: "Español",
    title: "Objetos perdidos",
    lines: [
      "Cierra el ujier la ventanilla",
      "y el año cabe en un cajón:",
      "un kilo de humo, la silla,",
      "algún acta más, el buzón.",
      "",
      "Afuera un pingüino de feria",
      "—¡qué frío!, ¿quién lo dejó?—",
      "pide en la web, con voz seria,",
      "un taxi que nunca llegó.",
    ],
    gloss:
      "The clerk closes up; a fairground penguin waits outside for a taxi.",
    alphabet: LATIN + "ñáéíóúü",
  },
  {
    language: "fr",
    name: "French",
    endonym: "Français",
    title: "Le greffier dort",
    lines: [
      "Où dort le vieux greffier, la nuit de Noël ?",
      "Dans son capharnaüm de dossiers jaunes,",
      "près d’un képi naïf tombé du ciel",
      "et d’un plan de L’Haÿ taché d’aulnes.",
      "",
      "Deux plaintes, ex æquo, réclament leur tour ;",
      "le wagon de minuit brûle ses freins là-bas.",
      "Il rêve, et son cœur bat : ça fait un bruit sourd,",
      "zinc, plâtre, gypse, hôtel, maître chat.",
    ],
    gloss: "The clerk sleeps through Christmas night among his yellow files.",
    alphabet: LATIN + "àâæçéèêëîïôœùûüÿ",
  },
  {
    language: "it",
    name: "Italian",
    endonym: "Italiano",
    title: "Il verbale",
    lines: [
      "L’usciere chiude la città a chiave,",
      "perché di notte, si sa, tutto può.",
      "Un jazz di tacchi, lì, sotto la trave,",
      "ed è già giovedì, o forse no.",
      "",
      "Più tardi un taxi, un kiwi, uno yogurt:",
      "la cena breve di chi fa i verbali.",
      "Il quorum dorme. Nessuno lo disturba.",
      "Resta la luce accesa sulle scale.",
    ],
    gloss: "The usher locks the city up; the quorum is asleep.",
    alphabet: LATIN + "àèéìòù",
  },
  {
    language: "pt",
    name: "Portuguese",
    endonym: "Português",
    title: "O júri dos pombos",
    lines: [
      "À noite, a câmara é um navio sem mar.",
      "O porteiro põe três chaves no balcão,",
      "boceja, e vê o relógio avançar",
      "num tique-taque de giz e de algodão.",
      "",
      "Lá fora há um táxi, um kiwi no chão",
      "e a gata Yara, sem avó nem avô.",
      "Aí o júri dos pombos levanta a mão",
      "e aprova a aurora. Ninguém votou.",
    ],
    gloss:
      "At night the chamber is a ship; a jury of pigeons approves the dawn.",
    alphabet: LATIN + "áàâãçéêíóôõú",
  },
  {
    language: "pl",
    name: "Polish",
    endonym: "Polski",
    title: "Biuro rzeczy znalezionych",
    lines: [
      "W ratuszu późno. Stróż gasi żyrandol,",
      "śpią w szufladach podania i ćwierć wiosny.",
      "Ktoś oddał tu słońce, żółte, jak nowe,",
      "więc leży na półce pod literą „S”.",
      "",
      "Źle by mu było wśród cegieł i mgły,",
      "a tak grzeje pieczęć, fikus i psy.",
      "Jutro ktoś przyjdzie. Zapyta o dzień.",
      "I hejnał go wyda za kwit i za cień.",
    ],
    gloss: "Somebody handed in the sun, and it is filed under S.",
    alphabet: "aąbcćdeęfghijklłmnńoóprsśtuwyzźż",
  },
  {
    language: "nl",
    name: "Dutch",
    endonym: "Nederlands",
    title: "De bode",
    lines: [
      "De bode sluit het stadhuis af om tien;",
      "zijn sleutelbos klinkt als een xylofoon.",
      "De poëzie van stempels, ongezien,",
      "ligt naast een geüpdatet quotum, keurig, schoon.",
      "",
      "Hé, dáár beweegt een papegaai, of nee:",
      "een ruïne van jassen, zó gevouwen.",
      "Hij fluistert: hè, blijf maar, drink wat thee.",
      "De coöperatie zal het wel vertrouwen.",
    ],
    gloss: "The keys ring like a xylophone, and a heap of coats is a parrot.",
    alphabet: LATIN + "áéèëïóöü",
  },
  {
    language: "fi",
    name: "Finnish",
    endonym: "Suomi",
    title: "Siirto",
    lines: [
      "Kaupungintalon kello lyö yötä.",
      "Vahtimestari jättää takkinsa tuoliin.",
      "On Åbosta tullut faksi, vain yksi rivi:",
      "”Šakki jatkuu. Siirrä hevonen öisin.”",
      "",
      "Satamassa nukkuu tyhjä džonkki.",
      "Hän etsii laudan, puhaltaa pölyn,",
      "ja ikkunan takana lumi",
      "pelaa valkeilla.",
    ],
    gloss: "A fax orders the next move in a chess game; the snow plays white.",
    alphabet: "abdefghijklmnoprsštuvyžåäö",
  },
  {
    language: "tr",
    name: "Turkish",
    endonym: "Türkçe",
    title: "Gece nöbeti",
    lines: [
      "Belediyede gece: çaycı ocağı söndürür,",
      "jaluzi iner, mühür uyur.",
      "Kâğıtlar fısıldaşır rafta, hep bir ağızdan;",
      "bir kuş, pencerede, sabahı bulur.",
      "",
      "Vezne boş, saat tam üç,",
      "İstanbul’dan bir vapur geçer gibi olur;",
      "şûra salonunda tek sandalye hâlâ",
      "konuşur, konuşur.",
    ],
    gloss: "The tea stove is out, the seal asleep; one chair goes on talking.",
    alphabet: "abcçdefgğhıijklmnoöprsştuüvyzâû",
  },
  {
    language: "ru",
    name: "Russian",
    endonym: "Русский",
    title: "Копия",
    lines: [
      "Ночь. В ратуше гаснет последний этаж,",
      "швейцар, как ёж, шуршит у дверей.",
      "Объявлен в розыск один карандаш",
      "и щепоть счастья прошлых дней.",
      "",
      "Фонарь у входа глядит на площадь,",
      "цифры часов плывут в дожде.",
      "Подпишет тишину, не ропща, дождь",
      "и копию выдаст немой воде.",
    ],
    gloss: "A pencil is reported missing; the rain signs and hands out a copy.",
    alphabet: "абвгдеёжзийклмнопрстуфхцчшщъыьэюя",
  },
  {
    language: "uk",
    name: "Ukrainian",
    endonym: "Українська",
    title: "Наказ про тишу",
    lines: [
      "Ніч. У ратуші гасне останній поверх.",
      "Сторож рахує ґудзики на пальті.",
      "Памʼять — це шафа: в ній ключ, і щоденник,",
      "і їжак, і чиєсь життя.",
      "",
      "Цвіркун диктує наказ про тишу,",
      "єдину копію, для зір.",
      "Фонтан підпише. А хто ж іще дише?",
      "Лише годинник і дубовий звір.",
    ],
    gloss:
      "A cricket dictates an order for silence, in one copy, for the stars.",
    alphabet: "абвгґдеєжзиіїйклмнопрстуфхцчшщьюяʼ",
  },
  {
    language: "ja",
    name: "Japanese",
    endonym: "日本語",
    title: "落とし物係",
    lines: [
      "夜の市役所。ねむれぬ窓が、ひとつ。",
      "ぞうきんをゆすぐ音、えんぴつのためいき。",
      "「ぼくも書類をたべたいだけ」とやぎは言う。",
      "ぺたり、ぽつり。はんこと、雨と、わすれもの。",
      "",
      "「ギター、ヌガー、ゼンマイ、ワニ、ヨット、",
      "オルゴール、ザクロ、ソックス、ゲタ、ゾウ、",
      "ピアノのフタ、ヘビ、ユズ、シャボン、ロボ、",
      "メモ、ムース、チョーク、セキセイインコ、",
      "ハサミ、ヒバリ、ホウキ、テレビ、ネジ、ナベ、",
      "グローブ、デンチ、ヤカン、シャツ、ランドセル、",
      "ポケット、エプロン、ペダル、ジュース、パイ」",
      "",
      "おちゃはさめ、ゆげがちぢんで、かぜになる。",
      "みずさしのそこに、月。ごじゅうの灯が、ぷつり。",
      "ろうかのざぶとんに、ほしがふたつ、せいざする。",
      "へんじはない。びわの実が、ぴかり、ぱちり。",
      "どこからか、よぶことば。「ちょっとまって、つづきはあした」",
    ],
    gloss: "The lost property clerk reads out the register to a goat.",
    alphabet:
      "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっ" +
      "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワンガギグゲゴザジズゼゾダデドバビブベボパピプペポャュョッー",
  },
  {
    language: "ko",
    name: "Korean",
    endonym: "한국어",
    title: "수위 아저씨",
    lines: [
      "밤의 시청, 불 꺼진 계단에",
      "수위 아저씨 홀로 열쇠를 세요.",
      "궤짝 속 도장이 물어요, 왜 안 자?",
      "얘기할 게 또 남았대요, 유리창에.",
      "",
      "빵 한 쪽, 커피 반 잔, 파란 서류 넉 장.",
      "야옹, 고양이가 뭐라고 적고 가면",
      "새벽이 타박타박 결재하러 와요.",
    ],
    gloss:
      "The caretaker counts keys; a cat writes a note, and the dawn signs it.",
    alphabet:
      "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ",
  },
  {
    language: "zh",
    name: "Simplified Chinese",
    endonym: "简体中文",
    title: "市政厅的夜",
    lines: [
      "一盏灯，二楼，三张椅子。",
      "印章睡了，算盘还醒着。",
      "钥匙数着门，门数着风。",
      "",
      "有人把月亮交到失物招领处，",
      "登记：圆，微凉，主人不详。",
      "天亮时，鹦鹉念完议程：",
      "“同意。”“同意。”永远同意。",
    ],
    gloss: "Somebody hands in the moon; the parrot carries every motion.",
    alphabet: "永",
  },
  {
    language: "zh-TW",
    name: "Traditional Chinese",
    endonym: "繁體中文",
    title: "公所的夜",
    lines: [
      "一盞燈，二樓，三張椅子。",
      "印章睡了，算盤還醒著。",
      "鑰匙數著門，門數著風。",
      "",
      "有人把月亮交到失物招領處，",
      "登記：圓，微涼，主人不詳。",
      "天亮時，鸚鵡念完議程：",
      "「同意。」「同意。」永遠同意。",
    ],
    gloss: "The same poem in the other script, for comparing the two.",
    alphabet: "永",
  },
];

/** A poem's text as its letters: lowercase, Hangul taken apart. */
export function lettersOf(poem: Poem): Set<string> {
  const text = [poem.title, ...poem.lines].join("\n");
  const letters = new Set(text.toLocaleLowerCase(poem.language));
  for (const syllable of text.match(/[가-힣]/g) ?? []) {
    const index = syllable.charCodeAt(0) - 0xac00;
    letters.add(
      "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor(index / 588)]!,
    );
    letters.add(
      "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"[
        Math.floor(index / 28) % 21
      ]!,
    );
  }
  return letters;
}

/** The letters of its alphabet a poem leaves out: none, if it is finished. */
export function missingFrom(poem: Poem): string[] {
  const letters = lettersOf(poem);
  return [...poem.alphabet].filter((letter) => !letters.has(letter));
}
