/**
 * One-shot extractor: SoccerWiki JSON dump (names only, no relational data)
 * -> curated pools in src/data/demo/soccerwiki.ts.
 *
 * Usage: pnpm tsx --tsconfig tsconfig.app.json scripts/extract-soccerwiki.ts
 *
 * The dump is NOT committed (see .gitignore); the generated TS file is.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

const NORM_MAP: Record<string, string> = {
  'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'ł': 'l', 'đ': 'd',
  'ð': 'd', 'þ': 'th', 'ı': 'i', 'ŋ': 'n', 'ħ': 'h', 'ĸ': 'k',
};

function norm(s: string): string {
  const mapped = s.replace(/[øæœßłđðþıŋħĸ]/gi, ch => NORM_MAP[ch.toLowerCase()] ?? ch);
  return mapped
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|[\s\-'])(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase());
}

/* Nation keyword tables: distinctive club/city tokens only.
 * Generic words (united, city, real, fc, athletic, inter, santos...) are
 * never bare tokens — only inside longer multi-word tokens. Longest token
 * wins, which disambiguates e.g. santos laguna (MX) vs santos (BR). */
const NATION_TOKENS: Record<string, string[]> = {
  GB: ['sunderland', 'blackburn', 'coventry', 'norwich', 'burnley', 'watford', 'stoke city', 'luton town', 'millwall', 'middlesbrough', 'derby county', 'portsmouth', 'plymouth', 'bristol city', 'bristol rovers', 'reading', 'swindon', 'peterborough', 'wigan', 'bolton', 'rochdale', 'tranmere', 'crewe', 'port vale', 'exeter', 'torquay', 'colchester', 'gillingham', 'wycombe', 'wimbledon', 'mk dons', 'queens park rangers', 'charlton', 'huddersfield', 'sheffield wednesday', 'sheffield united', 'leeds united', 'bradford', 'blackpool', 'preston', 'cardiff', 'swansea', 'wrexham', 'barnsley', 'doncaster', 'rotherham', 'shrewsbury', 'walsall', 'oxford united', 'cambridge', 'mansfield', 'chesterfield', 'stockport', 'oldham', 'york city', 'hartlepool', 'carlisle', 'morecambe', 'accrington', 'fleetwood', 'burton albion', 'cheltenham', 'forest green', 'newport county', 'crawley', 'stevenage', 'leyton orient', 'southend', 'south shields', 'grimsby', 'scunthorpe', 'barrow', 'harrogate', 'leeds united', 'west bromwich', 'hull city', 'birmingham city'],
  IT: ['sampdoria', 'empoli', 'spezia', 'cremonese', 'palermo', 'bari', 'catania', 'perugia', 'modena', 'reggina', 'ascoli', 'brescia', 'pescara', 'cesena', 'livorno', 'novara', 'vicenza', 'padova', 'triestina', 'taranto', 'foggia', 'salernitana', 'benevento', 'crotone', 'cosenza', 'reggiana', 'ternana', 'cittadella', 'sudtirol', 'virtus entella', 'avellino', 'catanzaro', 'trapani', 'lucchese', 'rende', 'virtus francavilla', 'portogruaro', 'hinterreggio', 'alcione', 'pro vercelli', 'alessandria', 'pontedera', 'grosseto', 'pistoiese', 'siena', 'arezzo', 'rimini', 'gubbio', 'olbia', 'sassari', 'fermana', 'vis pesaro', 'carrarese', 'pianese', 'legnago', 'lumezzane', 'pro patria', 'pro sesto', 'renate', 'giana erminio', 'hellas verona', 'chievo'],
  ES: ['real racing club', 'eibar', 'huesca', 'cadiz', 'elche', 'granada', 'levante', 'oviedo', 'sporting gijon', 'racing santander', 'zaragoza', 'tenerife', 'malaga', 'almeria', 'cordoba', 'murcia', 'numancia', 'albacete', 'lugo', 'ponferradina', 'mirandes', 'burgos', 'fc andorra', 'racing ferrol', 'cartagena', 'ibiza', 'deportivo la coruna', 'cultural leonesa', 'salamanca', 'extremadura', 'alcorcon', 'fuenlabrada', 'sabadell', 'castellon', 'logrones', 'amorebieta', 'eldens', 'elde', 'internacional de madrid', 'cf intercity', 'ceuta', 'melilla'],
  FR: ['saint etienne', 'bordeaux', 'metz', 'angers', 'dijon', 'caen', 'guingamp', 'bastia', 'sochaux', 'valenciennes', 'amiens', 'clermont', 'troyes', 'nimes', 'ajaccio', 'laval', 'annecy', 'grenoble', 'pau fc', 'rodez', 'quevilly', 'dunkerque', 'red star', 'paris fc', 'concarneau', 'martigues', 'orleans', 'chateauroux', 'arras football', 'creteil', 'sedan', 'nancy', 'niort', 'chamois niortais', 'villefranche', 'bourg peronnas', 'marignane', 'aubagne', 'versailles'],
  DE: ['schalke', 'hamburger sv', 'hertha', 'nurnberg', 'hannover', 'dusseldorf', 'darmstadt', 'paderborn', 'karlsruhe', 'kaiserslautern', 'st pauli', 'greuther furth', 'holstein kiel', 'elversberg', 'magdeburg', 'eintracht braunschweig', 'energie cottbus', 'carl zeiss jena', 'hansa rostock', 'duisburg', 'osnabruck', 'munster', 'arminia bielefeld', 'alemannia aachen', 'waldhof mannheim', 'ingolstadt', 'unterhaching', 'saarbrucken', 'ulm', 'regensburg', 'wehen', 'verl', 'rot weiss ahlen', 'rot weiss essen', 'fortuna koln', 'viktoria koln', 'ferl', 'havelse', 'oldenburg', 'meppen', 'lubeck', 'hallescher', 'zwickau', 'chemnitzer', 'erfurt', 'altglienicke', 'bochum'],
  PT: ['boavista', 'gil vicente', 'estoril', 'famalicao', 'casa pia', 'rio ave', 'arouca', 'moreirense', 'farense', 'estrela amadora', 'cd nacional', 'maritimo', 'academica de coimbra', 'belenenses', 'olhanense', 'pacos ferreira', 'tondela', 'chaves', 'portimonense', 'santa clara', 'feirense', 'penafiel', 'leixoes', 'mafra', 'vizela', 'oliveirense', 'vilafranquense', 'lusitania de lourosa', 'lourosa', 'torreense', 'benfica', 'santa clara', 'alverca', 'fc porto', 'sporting cp', 'sporting clube de portugal', 'vitoria guimaraes', 'vitoria setubal'],
  NL: ['feyenoord', 'utrecht', 'heerenveen', 'groningen', 'nec nijmegen', 'zwolle', 'sparta rotterdam', 'fortuna sittard', 'waalwijk', 'almere city', 'go ahead eagles', 'heracles', 'excelsior', 'willem ii', 'roda jc', 'nac breda', 'graafschap', 'cambuur', 'den haag', 'fc eindhoven', 'dordrecht', 'den bosch', 'oss', 'venlo', 'volendam', 'telstar', 'maastricht', 'helmond sport', 'deventer', 'ajax', 'psv', 'twente', 'az alkmaar', 'vitesse'],
  BR: ['palmeiras', 'sao paulo', 'gremio', 'internacional', 'atletico mineiro', 'cruzeiro', 'botafogo', 'fluminense', 'vasco', 'bahia', 'fortaleza', 'bragantino', 'athletico paranaense', 'cuiaba', 'goias', 'coritiba', 'america mineiro', 'ceara', 'sport recife', 'avai', 'chapecoense', 'ponte preta', 'guarani fc', 'vila nova', 'atletico goianiense', 'sampaio correa', 'crb', 'criciuma', 'ituano', 'londrina', 'novorizontino', 'mirassol', 'operario', 'paysandu', 'amazonas', 'moto club', 'prudentopolis', 'inter de limeira', 'inter de bebedouro', 'porto alegre', 'juventude', 'brusque', 'tombense', 'abc natal', 'nautico', 'confianca', 'ferroviario', 'botafogo da paraiba', 'flamengo', 'corinthians', 'santos fc', 'ec vitoria', 'nautico', 'santa cruz'],
  AR: ['ca union', 'boca juniors', 'independiente', 'san lorenzo', 'velez', 'lanus', 'banfield', 'argentinos juniors', 'huracan', 'colon', 'gimnasia', 'tigre', 'platense', 'defensa y justicia', 'arsenal sarandi', 'belgrano', 'talleres', 'godoy cruz', 'instituto', 'barracas central', 'newell', 'rosario central', 'union santa fe', 'sarmiento', 'central cordoba', 'atletico tucuman', 'aldosivi', 'patronato', 'quilmes', 'ferro carril oeste', 'chacarita', 'nueva chicago', 'san telmo', 'almagro', 'brown de adrogue', 'temperley', 'moron', 'estudiantes de caseros', 'agropecuario', 'river plate', 'racing club', 'estudiantes'],
  US: ['la galaxy', 'seattle sounders', 'portland timbers', 'atlanta united', 'inter miami', 'new york red bulls', 'new york city', 'toronto fc', 'vancouver whitecaps', 'montreal', 'chicago fire', 'dallas', 'houston dynamo', 'colorado rapids', 'new england revolution', 'philadelphia union', 'columbus crew', 'sporting kansas', 'real salt lake', 'austin fc', 'charlotte fc', 'cincinnati', 'nashville', 'orlando city', 'san jose earthquakes', 'minnesota united', 'st louis city', 'dc united', 'brampton city united', 'inter toronto', 'sporting kansas city', 'louisville city', 'tampa bay rowdies', 'los angeles galaxy', 'new york rb', 'vancouver fc', 'd c united', 'sacramento republic', 'phoenix rising', 'san antonio fc', 'el paso locomotive', 'new mexico united', 'oakland roots'],
  JP: ['urawa reds', 'kashima antlers', 'gamba osaka', 'cerezo osaka', 'kawasaki frontale', 'yokohama marinos', 'vissel kobe', 'sanfrecce hiroshima', 'fc tokyo', 'nagoya grampus', 'consadole sapporo', 'albirex niigata', 'jubilo iwata', 'kyoto sanga', 'sagan tosu', 'oita trinita', 'jef chiba', 'tochigi sc', 'ventforet kofu', 'montedio yamagata', 'fagiano okayama', 'tokushima vortis', 'roasso kumamoto', 'varen nagasaki', 'kagoshima united', 'ehime fc', 'mito hollyhock', 'zweigen kanazawa', 'renofa yamaguchi', 'blaublitz akita', 'iwaki fc', 'fujieda myfc', 'thespa gunma', 'kamatamare sanuki', 'urawa', 'yokohama', 'kawasaki', 'kobe', 'osaka', 'hiroshima', 'shimizu', 'sendai', 'vegalta'],
  TR: ['sivasspor', 'antalyaspor', 'alanyaspor', 'rizespor', 'samsunspor', 'kayserispor', 'gaziantep', 'adana demirspor', 'kasimpasa', 'karagumruk', 'pendikspor', 'hatayspor', 'ankaragucu', 'bursaspor', 'eskisehirspor', 'goztepe', 'denizlispor', 'gumushanespor', 'genclerbirligi', 'altay', 'bandirmaspor', 'sakaryaspor', 'kocaelispor', 'boluspor', 'erzurumspor', 'manisa', 'corum fk', 'bodrumspor', 'eyupspor', 'samsunspor', 'turk metal 1963', 'pendikspor', 'tuzlaspor', 'adanaspor', 'yeni malatyaspor', 'galatasaray', 'fenerbahce', 'besiktas', 'trabzonspor', 'konyaspor', 'bodrumspor'],
  MX: ['club america', 'chivas', 'cruz azul', 'pumas unam', 'tigres uanl', 'atlas', 'pachuca', 'santos laguna', 'tijuana', 'queretaro', 'necaxa', 'juarez', 'mazatlan', 'atletico san luis', 'toluca', 'leon', 'guadalajara', 'inter playa del carmen', 'cancun fc', 'tampico madero', 'tepatitlan', 'celaya', 'dorados', 'venados', 'correcaminos', 'la piedad', 'tlaxcala', 'monterrey', 'puebla'],
  CH: ['st gallen', 'luzern', 'grasshopper', 'lausanne', 'yverdon sport', 'thun', 'aarau', 'bellinzona', 'vaduz', 'wil', 'schaffhausen', 'xamax', 'winterthur', 'sion', 'young boys', 'zurich', 'basel', 'servette', 'lugano', 'stade nyonnais', 'baden', 'breitenrain', 'cham', 'kriens', 'rapperswil'],
  AT: ['rapid wien', 'sturm graz', 'lask', 'austria wien', 'wolfsberger', 'hartberg', 'klagenfurt', 'wsg tirol', 'altach', 'blau weiss linz', 'grazer ak', 'austria lustenau', 'ried', 'st polten', 'admira', 'horn', 'dornbirn', 'amstetten', 'kapfenberg', 'liefering', 'first vienna', 'bregenz', 'drau', 'stripsing', 'salzburg'],
  GR: ['aris thessaloniki', 'asteras tripolis', 'ofi crete', 'atromitos', 'lamia', 'volos', 'panetolikos', 'pas giannina', 'levadiakos', 'iraklis', 'larissa', 'xanthi', 'apollon smyrnis', 'ionikos', 'olympiacos', 'panathinaikos', 'aek athens', 'paok', 'panachaiki', 'kifisia', 'panserraikos', 'ael', 'nikh volou'],
  RU: ['akhmat grozny', 'krylia sovetov', 'rubin kazan', 'torpedo moskva', 'leningradets', 'fakel voronezh', 'baltika', 'khimki', 'dynamo makhachkala', 'zenit', 'spartak moskva', 'cska moskva', 'lokomotiv moskva', 'dinamo moskva', 'krasnodar', 'rostov', 'sochi', 'ural', 'orenburg', 'arsenal tula', 'shinnik', 'torpedo vladimir', 'ska khabarovsk', 'yenisey', 'neftekhimik', 'rodina moskva', 'torpedo vladimir'],
  UA: ['shakhtar', 'dynamo kyiv', 'dnipro', 'zorya', 'oleksandriya', 'kryvbas', 'polissya', 'kolos kovalivka', 'rukh lviv', 'chornomorets', 'metalist', 'vorskla', 'obolon', 'veres rivne', 'lnz cherkasy', 'mynai', 'oleksandriya', 'ingulets', 'livyi bereh', 'mynai', 'ingulets'],
  CZ: ['slavia praha', 'sparta praha', 'viktoria plzen', 'banik ostrava', 'slovan liberec', 'sigma olomouc', 'jablonec', 'mlada boleslav', 'teplice', 'zlin', 'slovacko', 'hradec kralove', 'pardubice', 'karvina', 'budejovice', 'dukla praha', 'bohemians', 'pribram', 'vyskov', 'brno', 'vlasim', 'opava', 'viktoria zizkov'],
  PL: ['rakow czestochowa', 'pogon szczecin', 'lechia gdansk', 'piast gliwice', 'widzew lodz', 'cracovia', 'zaglebie lubin', 'korona kielce', 'stal mielec', 'radomiak', 'puszcza niepolomice', 'legia', 'lech poznan', 'wisla krakow', 'gornik zabrze', 'slask wroclaw', 'arka gdynia', 'motor lublin', 'gks tychy', 'wisla plock', 'polonia warszawa', 'ruch chorzow', 'lks lodz', 'miedz legnica', 'gks katowice', 'znicz pruszkow', 'warta poznan'],
  DK: ['midtjylland', 'aarhus', 'aalborg', 'silkeborg', 'viborg', 'horsens', 'vejle', 'lyngby', 'randers', 'hvidovre', 'kolding', 'fredericia', 'hobro', 'helsingor', 'naestved', 'hb koge', 'fremad amager', 'b93', 'hillerod', 'koge', 'sonderjyske', 'hvidovre', 'hillerod'],
  SE: ['hacken', 'norrkoping', 'goteborg', 'halmstad', 'mjallby', 'sirius', 'brommapojkarna', 'varnberg', 'vasteras', 'orebro', 'gefle', 'utsikten', 'oddevold', 'sundsvall', 'malmo ff', 'aik', 'djurgarden', 'hammarby', 'elfsborg', 'kalmar', 'vasteras sk', 'landskrona', 'trelleborg', 'utsikten'],
  NO: ['bodo glimt', 'tromso', 'odd', 'sarpsborg', 'haugesund', 'stromsgodset', 'sandefjord', 'alesund', 'hamkam', 'fredrikstad', 'rosenborg', 'brann', 'viking', 'molde', 'lillestrom', 'mjondalen', 'kongsvinger', 'bryne', 'sogndal', 'ranheim', 'stabaek', 'sandnes ulf', 'asane', 'stabaek'],
  SA: ['ettifaq', 'taawoun', 'khaleej', 'raed', 'feiha', 'hazem', 'riyadh', 'okhdood', 'damac', 'wehda', 'abha', 'hilal', 'nassr', 'ittihad', 'shabab', 'fateh', 'ahli', 'adalah', 'jeddah club', 'al jabalain', 'al arabi', 'al bukiryah'],
  KR: ['jeonbuk', 'pohang steelers', 'fc seoul', 'suwon', 'daegu', 'incheon united', 'jeju united', 'gangwon', 'gimcheon sangmu', 'daejeon', 'gwangju', 'ulsan', 'seongnam', 'busan ipark', 'jeonnam dragons', 'cheongju', 'ansan greeners', 'gimpo', 'bucheon', 'cheonan', 'seoul e land', 'chungnam asan'],
};

/* Flagship D1 clubs already hand-written in football.ts — never duplicate. */
const FLAGSHIP_EXCLUDE = new Set(
  [
    'manchester united', 'manchester city', 'liverpool', 'chelsea', 'arsenal', 'tottenham hotspur',
    'newcastle united', 'aston villa', 'west ham united', 'brighton hove albion',
    'wolverhampton wanderers', 'everton', 'nottingham forest', 'brentford', 'fulham',
    'crystal palace', 'afc bournemouth', 'ipswich town', 'southampton fc', 'leicester city',
    'inter', 'ac milan', 'juventus fc', 'como 1907', 'as roma', 'ssc napoli', 'atalanta bc',
    'acf fiorentina', 'bologna fc', 'ss lazio', 'parma calcio', 'us sassuolo', 'genoa cfc',
    'udinese calcio', 'torino fc', 'cagliari calcio', 'venezia fc', 'us lecce', 'frosinone calcio', 'ac monza',
    'real madrid', 'atletico madrid', 'fc barcelona', 'sevilla fc', 'real sociedad', 'villarreal cf',
    'real betis', 'athletic club', 'valencia cf', 'celta de vigo', 'ca osasuna', 'girona fc',
    'rcd mallorca', 'rayo vallecano', 'getafe cf', 'ud las palmas', 'deportivo alaves', 'cd leganes',
    'rcd espanyol', 'real valladolid',
    'bayern munchen', 'borussia dortmund', 'rb leipzig', 'bayer leverkusen', 'eintracht frankfurt',
    'vfb stuttgart', 'borussia monchengladbach', 'vfl wolfsburg', 'sc freiburg', 'tsg hoffenheim',
    'werder bremen', 'fc augsburg', 'mainz 05', 'fc union berlin', 'fc koln', 'fc heidenheim',
    'paris saint germain', 'olympique marseille', 'olympique lyonnais', 'as monaco', 'losc lille',
    'stade rennais', 'ogc nice', 'rc lens', 'fc nantes', 'montpellier hsc', 'stade brestois',
    'toulouse fc', 'rc strasbourg', 'stade de reims', 'le havre ac', 'aj auxerre',
    'internazionale',
  ].map(norm),
);

const RESERVE_RE = /^(ii|iii|iv|2|3|b|c|u1[5-9]|u2[0-3]|jong|primavera|youth|women|ladies|wfc|futsal|beach|reserves?|academy|lions|eagles|talang|amateure|amateurs)$/;
const RESERVE_SUB = /(women|ladies|futsal|beach|academy|esports|talang|amateur)/;
const RESERVE_AGE_RE = /(^| )u ?(1[5-9]|2[0-3])( |$)/;

function isReserve(name: string): boolean {
  const n = ` ${norm(name)} `;
  if (RESERVE_SUB.test(n) || RESERVE_AGE_RE.test(n)) return true;
  return n.trim().split(' ').some(t => RESERVE_RE.test(t));
}

/* Blocklist: substrings that veto a nation's claim (cross-border lookalikes). */
const NATION_BLOCK: Record<string, string[]> = {
  PT: ['luanda', 'lobito', 'macau', 'bissau', 'praia', 'iquitos', 'quito', 'guayaquil', ' rj', 'maputo', 'hamm', 'la guaira'],
  AR: ['cali', 'bogota', 'medellin', 'cd platense', 'beirut', 'de france', 'montevideo', 'haitien', 'roma', 'villalbes', 'cauquenes', 'chorrera', 'del valle', 'independiente juniors', 'petrolero', 'fbc', 'velez cf', 'mostar', 'buceo', 'valencia', 'sportivo huracan', 'portoviejo', 'caracas', 'merida', 'cs san lorenzo', 'club river plate', 'colon fc', 'santa fe', 'yumbo', 'juventud independiente'],
  BR: ['vidigueira', 'trinidad', 'asuncion', 'montevideo', 'zejtun', 'de bogota', 'de palmira', 'ceif', 'pedras salgadas', 'evora', 'vasco sc'],
  SA: ['kuwait', 'benghazi', 'omdurman', 'tripoli', 'alexandria', 'baghdad', 'amman', 'beirut', 'doha', 'manama', 'muscat', 'khartoum', 'tunis', 'casablanca', 'rabat', 'sanaa', 'dubai', 'sharjah', 'aden', 'lusail', 'wakrah', 'ajman', 'quds', 'tanger', 'khemisset', 'khalil', 'ordon', 'sahel', 'ahmadi', 'al arabi sc', 'shabab al ahli', 'shabab al arabi', 'ittihad ahli'],
  MX: ['bogota', 'medellin', 'bucaramanga', 'khenifra', 'delmenhorst', 'huanuco', 'chivas usa', 'hidalgo'],
  US: ['nassau', 'kingston', 'galaxy floors'],
  NL: ['lasnamae', 'rabat', 'moreton', 'virton'],
  IT: ['lugano'],
  TR: ['semey'],
  DE: ['wels'],
  FR: ['zurich'],
  ES: ['mar menor', 'real cartagena', 'de cordoba', 'atletico levante', 'ilicitano', 'vetusta', 'recreativo granada', 'sestri'],
  GR: ['yeroskipou', 'gerolakkou'],
  GB: ['cardiff met', 'preston athletic'],
};

interface SwClub { name: string; short: string }

function tokenHit(paddedNormName: string, token: string): boolean {
  const t = norm(token);
  if (t.length < 4) return false;
  return paddedNormName.includes(` ${t} `) || paddedNormName.startsWith(`${t} `) || paddedNormName.endsWith(` ${t}`) || paddedNormName === ` ${t} `;
}

/* Prestige order per nation: matched clubs sort first, so D1 lineups get
 * the famous names and obscure fillers land in lower tiers. */
const NATION_PRIORITY: Record<string, string[]> = {
  GB: ['leeds united', 'sunderland', 'west bromwich', 'middlesbrough', 'blackburn', 'coventry', 'norwich', 'burnley', 'hull city', 'stoke city', 'watford', 'derby county', 'sheffield wednesday', 'sheffield united', 'birmingham city', 'queens park rangers', 'luton town', 'millwall', 'bristol city', 'cardiff', 'swansea', 'portsmouth', 'bolton', 'charlton', 'huddersfield', 'blackpool', 'preston', 'reading'],
  IT: ['empoli', 'palermo', 'bari', 'sampdoria', 'catania', 'brescia', 'hellas verona', 'ascoli', 'cesena', 'livorno', 'perugia', 'modena', 'pescara', 'crotone', 'benevento', 'spezia', 'cremonese', 'cittadella', 'sudtirol', 'reggina', 'vicenza', 'padova', 'salernitana', 'catanzaro', 'avellino', 'ternana'],
  ES: ['levante', 'granada', 'malaga', 'oviedo', 'cadiz', 'elche', 'almeria', 'tenerife', 'eibar', 'huesca', 'albacete', 'burgos', 'racing santander', 'sporting gijon', 'cordoba', 'murcia', 'salamanca', 'castellon', 'lugo', 'ponferradina', 'mirandes', 'cartagena', 'andorra', 'ferrol', 'sabadell', 'numancia'],
  FR: ['saint etienne', 'bordeaux', 'sochaux', 'bastia', 'guingamp', 'caen', 'dijon', 'troyes', 'amiens', 'metz', 'nimes', 'ajaccio', 'clermont', 'paris fc', 'annecy', 'laval', 'grenoble', 'rodez', 'pau fc', 'dunkerque', 'red star', 'martigues', 'valenciennes', 'nancy', 'sedan', 'orleans', 'chateauroux'],
  DE: ['schalke', 'hamburger sv', 'hertha', 'hannover', 'nurnberg', 'kaiserslautern', 'dusseldorf', 'bochum', 'paderborn', 'karlsruhe', 'magdeburg', 'greuther furth', 'st pauli', 'holstein kiel', 'darmstadt', 'elversberg', 'braunschweig', 'cottbus', 'rostock', 'duisburg', 'osnabruck', 'munster', 'bielefeld', 'aachen', 'mannheim', 'ingolstadt', 'saarbrucken', 'regensburg', 'unterhaching', 'ulm', 'verl', 'wehen'],
  PT: ['benfica', 'fc porto', 'sporting cp', 'sporting clube de portugal', 'braga', 'vitoria guimaraes', 'vitoria setubal', 'boavista', 'famalicao', 'casa pia', 'gil vicente', 'rio ave', 'estoril', 'arouca', 'moreirense', 'farense', 'santa clara', 'chaves', 'cd nacional', 'maritimo'],
  NL: ['ajax', 'psv', 'feyenoord', 'twente', 'az alkmaar', 'utrecht', 'vitesse', 'heerenveen', 'groningen', 'nec nijmegen', 'sparta rotterdam', 'fortuna sittard', 'zwolle', 'go ahead eagles', 'heracles', 'waalwijk', 'almere city', 'excelsior', 'cambuur', 'den haag', 'nac breda', 'venlo', 'volendam', 'eindhoven', 'dordrecht', 'maastricht', 'oss', 'den bosch', 'telstar'],
  BR: ['flamengo', 'palmeiras', 'corinthians', 'sao paulo', 'santos fc', 'gremio', 'internacional', 'atletico mineiro', 'cruzeiro', 'botafogo', 'fluminense', 'vasco', 'bahia', 'fortaleza', 'bragantino', 'athletico paranaense', 'cuiaba', 'goias', 'coritiba', 'ceara', 'sport recife', 'america mineiro', 'juventude', 'avai', 'chapecoense', 'ponte preta', 'guarani fc', 'vila nova', 'paysandu', 'criciuma', 'ituano', 'londrina', 'operario', 'crb', 'novorizontino', 'mirassol', 'amazonas', 'nautico', 'santa cruz', 'ec vitoria'],
  AR: ['boca juniors', 'river plate', 'racing club', 'independiente', 'san lorenzo', 'estudiantes', 'velez', 'newell', 'rosario central', 'lanus', 'argentinos juniors', 'banfield', 'huracan', 'colon', 'tigre', 'gimnasia', 'ca platense', 'union santa fe', 'defensa y justicia', 'godoy cruz', 'talleres', 'belgrano', 'instituto', 'atletico tucuman', 'sarmiento', 'barracas central', 'aldosivi', 'central cordoba', 'arsenal sarandi', 'quilmes', 'chacarita', 'temperley', 'almagro', 'patronato', 'san telmo'],
  US: ['seattle sounders', 'la galaxy', 'portland timbers', 'atlanta united', 'inter miami', 'new york city', 'new york red bulls', 'cincinnati', 'columbus crew', 'philadelphia union', 'nashville', 'orlando city', 'austin fc', 'dallas', 'houston dynamo', 'real salt lake', 'sporting kansas', 'toronto fc', 'vancouver whitecaps', 'montreal', 'chicago fire', 'colorado rapids', 'new england revolution', 'san jose earthquakes', 'minnesota united', 'st louis city', 'charlotte fc', 'louisville city', 'sacramento republic', 'tampa bay rowdies', 'los angeles galaxy', 'new york rb', 'vancouver fc', 'd c united', 'phoenix rising', 'san antonio fc', 'el paso locomotive', 'new mexico united', 'oakland roots'],
  JP: ['urawa', 'kashima antlers', 'kawasaki frontale', 'yokohama', 'kobe', 'gamba osaka', 'cerezo osaka', 'sanfrecce hiroshima', 'fc tokyo', 'nagoya grampus', 'consadole sapporo', 'albirex niigata', 'jubilo iwata', 'kyoto sanga', 'sagan tosu', 'oita trinita', 'jef chiba', 'tochigi sc', 'fagiano okayama', 'montedio yamagata', 'ventforet kofu', 'sendai', 'shimizu', 'roasso kumamoto', 'varen nagasaki', 'tokushima vortis', 'ehime fc', 'mito hollyhock', 'blaublitz akita', 'iwaki fc', 'kagoshima united'],
  TR: ['bodrum fk', 'galatasaray', 'fenerbahce', 'besiktas', 'trabzonspor', 'basaksehir', 'konyaspor', 'bodrumspor', 'sivasspor', 'antalyaspor', 'alanyaspor', 'rizespor', 'samsunspor', 'kayserispor', 'gaziantep', 'adana demirspor', 'kasimpasa', 'karagumruk', 'hatayspor', 'ankaragucu', 'goztepe', 'pendikspor', 'eyupspor', 'yeni malatyaspor', 'denizlispor', 'bursaspor', 'eskisehirspor', 'altay', 'genclerbirligi', 'manisa', 'bandirmaspor', 'sakaryaspor', 'kocaelispor', 'boluspor', 'erzurumspor', 'corum fk', 'adanaspor'],
  MX: ['club america', 'tigres uanl', 'monterrey', 'cruz azul', 'pumas unam', 'guadalajara', 'toluca', 'atlas', 'leon', 'pachuca', 'santos laguna', 'tijuana', 'queretaro', 'puebla', 'necaxa', 'juarez', 'mazatlan', 'atletico san luis', 'cancun fc', 'tampico madero', 'celaya', 'dorados', 'tepatitlan', 'tlaxcala', 'venados', 'correcaminos', 'la piedad', 'inter playa del carmen'],
  CH: ['young boys', 'basel', 'zurich', 'servette', 'st gallen', 'lugano', 'luzern', 'sion', 'lausanne', 'winterthur', 'thun', 'grasshopper', 'aarau', 'bellinzona', 'vaduz', 'xamax', 'wil', 'schaffhausen', 'baden', 'cham', 'kriens', 'nyonnais'],
  AT: ['salzburg', 'sturm graz', 'rapid wien', 'lask', 'austria wien', 'wolfsberger', 'hartberg', 'klagenfurt', 'tirol', 'altach', 'blau weiss linz', 'grazer ak', 'lustenau', 'ried', 'polten', 'admira', 'horn', 'amstetten', 'kapfenberg', 'liefering', 'first vienna', 'bregenz', 'dornbirn'],
  GR: ['olympiacos', 'panathinaikos', 'paok', 'aek athens', 'aris thessaloniki', 'asteras tripolis', 'ofi crete', 'atromitos fc', 'panetolikos', 'levadiakos', 'pas giannina', 'lamia', 'volos', 'panachaiki', 'larissa', 'xanthi', 'ionikos', 'kifisia', 'panserraikos', 'apollon smyrnis'],
  RU: ['zenit', 'spartak moskva', 'cska moskva', 'lokomotiv moskva', 'dinamo moskva', 'krasnodar', 'rostov', 'rubin kazan', 'akhmat grozny', 'krylia sovetov', 'sochi', 'orenburg', 'ural', 'fakel voronezh', 'baltika', 'khimki', 'torpedo moskva', 'torpedo vladimir', 'arsenal tula', 'shinnik', 'ska khabarovsk', 'yenisey', 'neftekhimik', 'rodina moskva'],
  UA: ['shakhtar', 'dynamo kyiv', 'dnipro', 'zorya', 'oleksandriya', 'kryvbas', 'polissya', 'kolos kovalivka', 'rukh lviv', 'chornomorets', 'metalist', 'vorskla', 'obolon', 'veres rivne', 'lnz cherkasy', 'mynai', 'ingulets'],
  CZ: ['slavia praha', 'sparta praha', 'viktoria plzen', 'banik ostrava', 'slovan liberec', 'sigma olomouc', 'jablonec', 'mlada boleslav', 'teplice', 'zlin', 'slovacko', 'hradec kralove', 'pardubice', 'karvina', 'budejovice', 'dukla praha', 'bohemians', 'pribram', 'brno', 'opava', 'viktoria zizkov', 'vlasim', 'vyskov'],
  PL: ['legia', 'lech poznan', 'rakow czestochowa', 'lechia gdansk', 'pogon szczecin', 'gornik zabrze', 'wisla krakow', 'slask wroclaw', 'piast gliwice', 'cracovia', 'widzew lodz', 'korona kielce', 'radomiak', 'stal mielec', 'zaglebie lubin', 'arka gdynia', 'motor lublin', 'gks tychy', 'wisla plock', 'polonia warszawa', 'ruch chorzow', 'lks lodz', 'miedz legnica', 'gks katowice', 'warta poznan', 'puszcza niepolomice', 'znicz pruszkow'],
  DK: ['copenhagen', 'midtjylland', 'brondby', 'aarhus gf', 'aalborg', 'silkeborg', 'randers', 'viborg', 'horsens', 'vejle', 'lyngby', 'hvidovre', 'fredericia', 'hobro', 'helsingor', 'naestved', 'hb koge', 'hillerod', 'fremad amager', 'aarhus fremad'],
  SE: ['malmo ff', 'aik', 'djurgarden', 'hammarby', 'elfsborg', 'hacken', 'norrkoping', 'goteborg', 'sirius', 'brommapojkarna', 'kalmar', 'halmstad', 'mjallby', 'varnberg', 'vasteras', 'orebro', 'gefle', 'sundsvall', 'oddevold', 'utsikten', 'landskrona'],
  NO: ['rosenborg', 'molde', 'bodo glimt', 'brann', 'viking', 'tromso', 'lillestrom', 'sarpsborg', 'odd', 'haugesund', 'stromsgodset', 'sandefjord', 'alesund', 'hamkam', 'fredrikstad', 'stabaek', 'mjondalen', 'kongsvinger', 'bryne', 'sogndal', 'ranheim', 'sandnes ulf', 'asane'],
  SA: ['hilal', 'nassr', 'ittihad', 'ahli', 'shabab', 'ettifaq', 'taawoun', 'fateh', 'khaleej', 'raed', 'feiha', 'hazem', 'wehda', 'damac', 'riyadh', 'okhdood', 'jabalain', 'bukiryah', 'adalah', 'arabi', 'jeddah club'],
  KR: ['jeonbuk', 'ulsan', 'seoul', 'pohang steelers', 'suwon', 'daegu', 'incheon united', 'jeju united', 'gangwon', 'gimcheon sangmu', 'daejeon', 'gwangju', 'seongnam', 'busan ipark', 'jeonnam dragons', 'cheongju', 'ansan greeners', 'gimpo', 'bucheon', 'cheonan', 'e land', 'chungnam asan'],
};

function priorityScore(iso: string, name: string): number {
  const n = ` ${norm(name)} `;
  const list = NATION_PRIORITY[iso] ?? [];
  for (let i = 0; i < list.length; i++) {
    if (tokenHit(n, list[i])) return i;
  }
  return 999;
}

const CORE_LEAD = new Set(['ae', 'apo', 'ao', 'ac', 'fc', 'sc', 'as', 'ca', 'cd', 'cf', 'ud', 'sd', 'fk', 'sk', 'nk', 'if', 'bk', 'ec', 'sp', '1', 'real', 'club', 'atletico', 'deportivo', 'union', 'united']);
const CORE_TRAIL = new Set(['fc', 'sc', 'cf', 'ac', 'cd', 'bk', 'fk', 'sk', 'ec', 'sp', 'if', 'sfc', 'scc', 'calcio', 'club', 'de', 'ge']);

function coreKey(name: string): string {
  const parts = norm(name).split(' ').filter(Boolean);
  while (parts.length > 1 && CORE_LEAD.has(parts[0])) parts.shift();
  while (parts.length > 1 && CORE_TRAIL.has(parts[parts.length - 1])) parts.pop();
  return parts.join(' ');
}

function lev(a: string, b: string): number {
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return dp[b.length];
}
function assignNation(name: string): string | null {
  const n = ` ${norm(name)} `;
  let best: { iso: string; len: number } | null = null;
  for (const [iso, tokens] of Object.entries(NATION_TOKENS)) {
    const blocked = (NATION_BLOCK[iso] ?? []).some(b => n.includes(norm(b)));
    if (blocked) continue;
    for (const raw of tokens) {
      const t = norm(raw);
      if (t.length < 4) continue;
      if (n.includes(` ${t} `) || n.startsWith(`${t} `) || n.endsWith(` ${t}`) || n === ` ${t} `) {
        if (!best || t.length > best.len) best = { iso, len: t.length };
      }
    }
  }
  return best?.iso ?? null;
}

function main(): void {
  const files = readdirSync(ROOT).filter(f => /^SoccerWiki_.*\.json$/.test(f));
  if (files.length === 0) throw new Error('SoccerWiki JSON dump not found in repo root');
  const dump = JSON.parse(readFileSync(join(ROOT, files[0]), 'utf8')) as {
    PlayerData: { ID: number; Forename: string; Surname: string }[];
    ClubData: { ID: number; Name: string; ShortName: string }[];
    StadiumData: { ID: number; Name: string }[];
  };

  /* ---- clubs per nation ---- */
  const clubsByNation = new Map<string, SwClub[]>();
  const seenNames = new Set<string>();
  let skippedReserve = 0, skippedFlagship = 0, unmatched = 0;
  for (const c of dump.ClubData) {
    const name = (c.Name || '').trim();
    if (!name || isReserve(name)) { skippedReserve++; continue; }
    const key = norm(name);
    if (FLAGSHIP_EXCLUDE.has(key) || seenNames.has(key)) { skippedFlagship++; continue; }
    const iso = assignNation(name);
    if (!iso) { unmatched++; continue; }
    seenNames.add(key);
    const short = (c.ShortName || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || key.slice(0, 3).toUpperCase();
    const list = clubsByNation.get(iso) ?? [];
    list.push({ name, short });
    clubsByNation.set(iso, list);
  }
  for (const [iso, list] of clubsByNation) {
    list.sort((a, b) => priorityScore(iso, a.name) - priorityScore(iso, b.name) || a.name.localeCompare(b.name));
    const kept: SwClub[] = [];
    const cores: string[] = [];
    for (const c of list) {
      const core = coreKey(c.name);
      if (cores.includes(core)) continue;
      if (core.length >= 8 && cores.some(k => k.length >= 8 && lev(k, core) <= 2)) continue;
      cores.push(core);
      kept.push(c);
    }
    clubsByNation.set(iso, kept.slice(0, 44));
  }

  /* ---- stadiums per nation ---- */
  const stadByNation = new Map<string, string[]>();
  const seenStad = new Set<string>();
  for (const s of dump.StadiumData) {
    const name = (s.Name || '').trim();
    if (name.length < 4) continue;
    const key = norm(name);
    if (seenStad.has(key)) continue;
    const iso = assignNation(name);
    if (!iso) continue;
    seenStad.add(key);
    const list = stadByNation.get(iso) ?? [];
    list.push(name);
    stadByNation.set(iso, list);
  }
  for (const list of stadByNation.values()) {
    list.sort((a, b) => a.localeCompare(b));
    if (list.length > 24) list.length = 24;
  }

  /* ---- player name pools by frequency ---- */
  const firstFreq = new Map<string, number>();
  const lastFreq = new Map<string, number>();
  for (const p of dump.PlayerData) {
    const f = titleCase((p.Forename || '').trim());
    const l = titleCase((p.Surname || '').trim());
    if (/^[\p{L}][\p{L}\s\-']{1,17}$/u.test(f)) firstFreq.set(f, (firstFreq.get(f) ?? 0) + 1);
    if (/^[\p{L}][\p{L}\s\-']{1,19}$/u.test(l)) lastFreq.set(l, (lastFreq.get(l) ?? 0) + 1);
  }
  const top = (m: Map<string, number>, n: number): string[] =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => w);
  const first = top(firstFreq, 800);
  const last = top(lastFreq, 2500);

  /* ---- emit ---- */
  const str = (s: string): string => JSON.stringify(s);
  const out: string[] = [];
  out.push('/** AUTO-GENERATED by scripts/extract-soccerwiki.ts — do not edit by hand. */');
  out.push('/** Real club/stadium/player names extracted from the SoccerWiki dump. */');
  out.push('');
  out.push('export interface SoccerWikiClub { name: string; short: string }');
  out.push('');
  out.push('export const SOCCERWIKI_CLUBS: Record<string, SoccerWikiClub[]> = {');
  for (const iso of Object.keys(NATION_TOKENS)) {
    const list = clubsByNation.get(iso) ?? [];
    out.push(`  ${iso}: [${list.map(c => `{ name: ${str(c.name)}, short: ${str(c.short)} }`).join(', ')}],`);
  }
  out.push('};');
  out.push('');
  out.push('export const SOCCERWIKI_STADIUMS: Record<string, string[]> = {');
  for (const iso of Object.keys(NATION_TOKENS)) {
    const list = stadByNation.get(iso) ?? [];
    out.push(`  ${iso}: [${list.map(str).join(', ')}],`);
  }
  out.push('};');
  out.push('');
  out.push(`export const SOCCERWIKI_FIRST: string[] = [${first.map(str).join(', ')}];`);
  out.push('');
  out.push(`export const SOCCERWIKI_LAST: string[] = [${last.map(str).join(', ')}];`);
  out.push('');
  writeFileSync(join(ROOT, 'src/data/demo/soccerwiki.ts'), out.join('\n'));

  console.log(`clubs assigned: ${[...clubsByNation.values()].reduce((s, l) => s + l.length, 0)} (unmatched ${unmatched}, reserve ${skippedReserve}, flagship/dup ${skippedFlagship})`);
  for (const iso of Object.keys(NATION_TOKENS)) {
    console.log(`  ${iso}: clubs=${clubsByNation.get(iso)?.length ?? 0} stadiums=${stadByNation.get(iso)?.length ?? 0}`);
  }
  console.log(`names: first=${first.length} last=${last.length}`);
}

main();
