import { NAME_POOLS, pickFirstName, pickLastName } from '@/data/names';
import { SOCCERWIKI_CLUBS, SOCCERWIKI_STADIUMS, type SoccerWikiClub } from './soccerwiki';
import { REAL_SQUADS, type RealSquadPlayer } from './realSquads';
import type {
  FootClub, FootPlayer, FootPosition, FootSkills, FootStaffMember,
  FootTactics, FootCompetition, FootLeagueStanding, FootMatchResult,
  KeyPlayer, ClubRatings, BoardExpectations,
} from '@/types';
import { uid, stableId } from '@/lib/util/id';
import { Rng, hashStr } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { addDays } from '@/lib/util/date';
import { buildCupSchedule } from '@/engine/football/cup';

/**
 * Football world: 25 nations, multi-tier promotions/relegations, seeded
 * continental cups. Hand-written flagship top divisions (ITA/ENG/ESP) sit
 * above procedurally generated divisions. Lower divisions carry reduced
 * squads on purpose — the simulation engine only needs ~6 players per club
 * to produce trustworthy ratings, and localStorage quota is the hard cap.
 */

export const DEFAULT_SEASON_START = `${new Date().getFullYear()}-08-01`;

export interface LeagueSpec {
  id: string;
  name: string;
  shortName?: string;
  country: string;
  tier: number;
  clubs: { name: string; short: string; city: string; color: string; stadium: string; cap: number; reputation: number; budget: number }[];
}

export type NationCategory = 'flagship' | 'major' | 'minor';

export interface NationLayout {
  iso: string;
  name: string;
  category: NationCategory;
  strength: number;
  colors: string[];
  cities: string[];
  clubPatterns: string[];
  stadiumPatterns: string[];
  leagueNames: string[]; // per tier 1..N
}

/* -------------------------------------------------------------------------
 *  NATION LAYOUTS
 *  ---------------------------------------------------------------------- */

const NATION_LAYOUTS: NationLayout[] = [
  {
    iso: 'GB', name: 'Inghilterra', category: 'flagship', strength: 93,
    colors: ['#dc1f1f', '#1b458f', '#7a263c', '#003399', '#132257'],
    cities: ['Londra', 'Manchester', 'Liverpool', 'Birmingham', 'Newcastle', 'Leeds', 'Sheffield', 'Nottingham', 'Leicester', 'Southampton', 'Bristol', 'Brighton', 'Norwich', 'Sunderland', 'Blackburn', 'Coventry'],
    clubPatterns: ['{city} United', '{city} City', 'FC {city}', '{city} Athletics', '{city} Rovers', '{city} Wednesday'],
    stadiumPatterns: ['{city} Park', 'Stadio {city}', 'Arena {city}'],
    leagueNames: ['Premier League', 'Championship', 'League One'],
  },
  {
    iso: 'IT', name: 'Italia', category: 'flagship', strength: 92,
    colors: ['#0068a8', '#e2001a', '#0a6e3a', '#92111c', '#5b21b6'],
    cities: ['Milano', 'Roma', 'Torino', 'Napoli', 'Firenze', 'Genova', 'Bologna', 'Verona', 'Cagliari', 'Udine', 'Bergamo', 'Palermo', 'Bari', 'Catania', 'Parma', 'Venezia'],
    clubPatterns: ['{city} Calcio', 'AC {city}', 'FC {city}', 'US {city}', 'AS {city}', 'Virtus {city}'],
    stadiumPatterns: ['Stadio {city}', 'Arena {city}', 'Campo Sportivo {city}'],
    leagueNames: ['Serie A', 'Serie B', 'Serie C'],
  },
  {
    iso: 'ES', name: 'Spagna', category: 'flagship', strength: 94,
    colors: ['#c60b1e', '#a50044', '#0bb564', '#1b458f', '#fdb913'],
    cities: ['Madrid', 'Barcellona', 'Valencia', 'Siviglia', 'Bilbao', 'Malaga', 'Saragozza', 'Vigo', 'Siviglia', 'San Sebastián', 'Villareal', 'Palma', 'Granada', 'La Coruña', 'Alicante', 'Valladolid'],
    clubPatterns: ['Real {city}', 'RC {city}', 'CD {city}', 'Club {city}', 'Deportivo {city}', 'Atlético {city}'],
    stadiumPatterns: ['Estadio {city}', 'Campo de {city}', 'La Armeria de {city}'],
    leagueNames: ['LaLiga', 'LaLiga 2', 'Primera RFEF'],
  },
  {
    iso: 'FR', name: 'Francia', category: 'major', strength: 88,
    colors: ['#2b5b9d', '#0055a4', '#d52b1e', '#1e3a8a', '#eab308'],
    cities: ['Parigi', 'Marsiglia', 'Lione', 'Tolosa', 'Nizza', 'Lilla', 'Bordeaux', 'Nantes', 'Monaco', 'Strasburgo', 'Rennes', 'Montpellier', 'Saint-Étienne', 'Lens', 'Metz', 'Le Havre'],
    clubPatterns: ['{city} Saint-Germain', 'Olympique {city}', 'RC {city}', 'FC {city}', 'AS {city}', 'Stade {city}'],
    stadiumPatterns: ['Parc de {city}', 'Stade {city}', 'Vélodrome de {city}'],
    leagueNames: ['Ligue 1', 'Ligue 2', 'National'],
  },
  {
    iso: 'DE', name: 'Germania', category: 'major', strength: 90,
    colors: ['#dc052d', '#f5b800', '#004d98', '#1e3a8a', '#111'],
    cities: ['Monaco', 'Berlino', 'Dortmund', 'Lipsia', 'Francoforte', 'Amburgo', 'Stoccarda', 'Colonia', 'Brema', 'Leverkusen', 'Augusta', 'Magonza', 'Friburgo', 'Hannover', 'Norimberga', 'Bochum'],
    clubPatterns: ['{city} 04', 'FC {city}', 'SV {city}', 'Borussia {city}', 'VfL {city}', 'TSG {city}'],
    stadiumPatterns: ['Arena {city}', 'Westfalenstadion {city}', 'Olympiastadion {city}'],
    leagueNames: ['Bundesliga', '2. Bundesliga', '3. Liga'],
  },
  {
    iso: 'PT', name: 'Portogallo', category: 'major', strength: 82,
    colors: ['#0bb564', '#d52b1e', '#1e3a8a', '#fdb913', '#111'],
    cities: ['Lisbona', 'Porto', 'Braga', 'Coimbra', 'Faro', 'Funchal', 'Guimarães', 'Setúbal', 'Aveiro', 'Vila Nova de Gaia', 'Portimão', 'Chaves', 'Paços de Ferreira', 'Gil Vicente', 'Estoril', 'Leiria'],
    clubPatterns: ['Sporting {city}', 'FC {city}', 'SC {city}', 'Vitória de {city}', 'Belenenses {city}', 'Académico {city}'],
    stadiumPatterns: ['Estádio {city}', 'Arena de {city}', 'Estádio Municipal de {city}'],
    leagueNames: ['Liga Portugal', 'Liga Portugal 2'],
  },
  {
    iso: 'NL', name: 'Paesi Bassi', category: 'major', strength: 84,
    colors: ['#f36c21', '#003399', '#dc052d', '#111', '#d4af37'],
    cities: ['Amsterdam', 'Rotterdam', 'L\'Aia', 'Utrecht', 'Eindhoven', 'Alkmaar', 'Groninga', 'Twente', 'Breda', 'Heerenveen', 'Nimega', 'Zwolle', 'Sittard', 'Leeuwarden', 'Den Bosch', 'Apeldoorn'],
    clubPatterns: ['Ajax {city}', 'Sparta {city}', 'PSV {city}', 'FC {city}', 'AZ {city}', 'Vitesse {city}'],
    stadiumPatterns: ['Johan Cruijff Stadium {city}', 'De Kuip {city}', 'Arena {city}'],
    leagueNames: ['Eredivisie', 'Eerste Divisie'],
  },
  {
    iso: 'BR', name: 'Brasile', category: 'major', strength: 88,
    colors: ['#009c3b', '#ffdf00', '#002776', '#d52b1e', '#111'],
    cities: ['San Paolo', 'Rio de Janeiro', 'Belo Horizonte', 'Porto Alegre', 'Curitiba', 'Fortaleza', 'Salvador', 'Recife', 'Goiânia', 'Florianópolis', 'Campinas', 'Santos', 'Niterói', 'Manaus', 'Cuiabá', 'Vitoria'],
    clubPatterns: ['SC {city}', 'Clube de Regatas {city}', 'EC {city}', 'Flamengo {city}', 'Corinthians {city}', 'Botafogo {city}'],
    stadiumPatterns: ['Estádio {city}', 'Maracanã {city}', 'Arena {city}'],
    leagueNames: ['Brasileirão', 'Série B', 'Série C'],
  },
  {
    iso: 'AR', name: 'Argentina', category: 'major', strength: 78,
    colors: ['#75aadb', '#1b458f', '#e2001a', '#f5b800', '#111'],
    cities: ['Buenos Aires', 'Rosario', 'Córdoba', 'La Plata', 'Mendoza', 'Mar del Plata', 'Santa Fe', 'Tucumán', 'Salta', 'Neuquén', 'Corrientes', 'San Juan', 'Bahía Blanca', 'San Miguel de Tucumán', 'Paraná', 'Resistencia'],
    clubPatterns: ['CA {city}', 'Racing {city}', 'River Plate {city}', 'Estudiantes {city}', 'Newell\'s {city}', 'Colón de {city}'],
    stadiumPatterns: ['Estadio {city}', 'La Bombonera {city}', 'Monumental de {city}'],
    leagueNames: ['Primera División', 'Primera B Nacional'],
  },
  {
    iso: 'US', name: 'Stati Uniti', category: 'major', strength: 66,
    colors: ['#3c3b6e', '#b22234', '#1e3a8a', '#f5b800', '#0bb564'],
    cities: ['New York', 'Los Angeles', 'Chicago', 'Miami', 'Atlanta', 'Seattle', 'Boston', 'Dallas', 'Houston', 'Denver', 'Filadelfia', 'San Francisco', 'Portland', 'Kansas City', 'Charlotte', 'Orlando'],
    clubPatterns: ['{city} United', '{city} City FC', 'Inter {city}', 'FC {city}', 'Revolution {city}', 'LA Galaxy {city}'],
    stadiumPatterns: ['{city} Stadium', 'Soccer Park {city}', 'Arena {city}'],
    leagueNames: ['MLS', 'USL Championship'],
  },
  {
    iso: 'JP', name: 'Giappone', category: 'major', strength: 71,
    colors: ['#bc002d', '#fff', '#1e3a8a', '#0bb564', '#111'],
    cities: ['Tokyo', 'Osaka', 'Nagoya', 'Yokohama', 'Sapporo', 'Fukuoka', 'Sendai', 'Kawasaki', 'Saitama', 'Hiroshima', 'Kobe', 'Kyoto', 'Oita', 'Chiba', 'Shimizu', 'Niigata'],
    clubPatterns: ['{city} FC', 'FC {city}', 'Urawa {city}', 'Kashima {city}', 'Gamba {city}', 'Cerezo {city}'],
    stadiumPatterns: ['{city} Stadium', 'Sun God Stadium {city}', 'Domo di {city}'],
    leagueNames: ['J1 League', 'J2 League'],
  },
  {
    iso: 'TR', name: 'Turchia', category: 'major', strength: 67,
    colors: ['#e30a17', '#1b458f', '#f5b800', '#111', '#0a6e3a'],
    cities: ['Istanbul', 'Ankara', 'Smirne', 'Bursa', 'Adalia', 'Trebisonda', 'Adana', 'Gaziantepe', 'Konya', 'Kayseri', 'Eskişehir', 'Diyarbakır', 'Samsun', 'Kocaeli', 'Alanya', 'Sivas'],
    clubPatterns: ['Fenerbahçe {city}', 'Beşiktaş {city}', 'Galatasaray {city}', 'Başakşehir {city}', 'Trabzonspor {city}', 'Konyaspor {city}'],
    stadiumPatterns: ['Stadium {city}', 'Arena {city}', 'Olimpico di {city}'],
    leagueNames: ['Süper Lig', '1. Lig'],
  },
  {
    iso: 'MX', name: 'Messico', category: 'major', strength: 63,
    colors: ['#006847', '#ce1126', '#1b458f', '#f5b800', '#111'],
    cities: ['Città del Messico', 'Guadalajara', 'Monterrey', 'Puebla', 'Tijuana', 'León', 'Querétaro', 'Toluca', 'Veracruz', 'Morelia', 'Cancún', 'Aguascalientes', 'San Luis Potosí', 'Chihuahua', 'Culiacán', 'Mazatlán'],
    clubPatterns: ['Club {city}', 'CD {city}', 'Atlas {city}', 'Xolos de {city}', 'Rayados {city}', 'Universitario {city}'],
    stadiumPatterns: ['Estadio {city}', 'Estadio Azteca {city}', 'Arena {city}'],
    leagueNames: ['Liga MX', 'Liga de Expansión'],
  },
  {
    iso: 'CH', name: 'Svizzera', category: 'minor', strength: 74,
    colors: ['#d52b1e', '#fff', '#1b458f', '#f5b800', '#111'],
    cities: ['Zurigo', 'Basilea', 'Ginevra', 'Berna', 'Losanna', 'Lucerna', 'San Gallo', 'Lugano', 'Sion', 'Winterthur', 'Thun', 'Vaduz', 'Bellinzona', 'Aarau', 'Yverdon', 'Wil'],
    clubPatterns: ['FC {city}', 'Grasshopper {city}', 'Servette {city}', 'Young Boys {city}', 'YB {city}', 'Aarau {city}'],
    stadiumPatterns: ['St. Jakob-Park {city}', 'Wankdorf {city}', 'Stade {city}'],
    leagueNames: ['Super League', 'Challenge League'],
  },
  {
    iso: 'AT', name: 'Austria', category: 'minor', strength: 70,
    colors: ['#ed2939', '#fff', '#f5b800', '#111', '#1e3a8a'],
    cities: ['Vienna', 'Graz', 'Linz', 'Salisburgo', 'Innsbruck', 'Klagenfurt', 'Wolfsberg', 'Wattens', 'Hartberg', 'Ried', 'Altach', 'St. Pölten', 'Lustenau', 'Amstetten', 'Liefering', 'Vorwarts'],
    clubPatterns: ['Austria {city}', 'SK {city}', 'Rapid {city}', 'WSG {city}', 'TSV {city}', 'Kapfenberg {city}'],
    stadiumPatterns: ['Generali Arena {city}', 'Stadium {city}', 'Arena {city}'],
    leagueNames: ['Bundesliga Austria', '2. Liga Austria'],
  },
  {
    iso: 'GR', name: 'Grecia', category: 'minor', strength: 66,
    colors: ['#0d5eaf', '#fff', '#1b458f', '#f5b800', '#111'],
    cities: ['Atene', 'Salonicco', 'Patrasso', 'Larissa', 'Volos', 'Candia', 'Ioannina', 'Tripoli', 'Xanthi', 'Serr', 'Aigaleo', 'Calamata', 'Rodi', 'Pireo', 'Cozza', 'Livadeia'],
    clubPatterns: ['Olympiacos {city}', 'Panathinaikos {city}', 'AEK {city}', 'PAOK {city}', 'Asteras {city}', 'Volos NFC {city}'],
    stadiumPatterns: ['Karaiskakis {city}', 'Olimpico di {city}', 'Stadio di {city}'],
    leagueNames: ['Super League', 'Super League 2'],
  },
  {
    iso: 'RU', name: 'Russia', category: 'minor', strength: 70,
    colors: ['#d52b1e', '#0033a0', '#fff', '#f5b800', '#111'],
    cities: ['Mosca', 'San Pietroburgo', 'Kazan', 'Ekaterinburg', 'Sochi', 'Rostov', 'Krasnodar', 'Novosibirsk', 'Samara', 'Perm', 'Nizhny Novgorod', 'Ufa', 'Tula', 'Orenburg', 'Ryazan', 'Volgograd'],
    clubPatterns: ['CSKA {city}', 'Spartak {city}', 'Dinamo {city}', 'Zenit {city}', 'Lokomotiv {city}', 'Torpedo {city}'],
    stadiumPatterns: ['Luzhniki {city}', 'Arena {city}', 'Stadio di {city}'],
    leagueNames: ['Premier Liga', 'First League'],
  },
  {
    iso: 'UA', name: 'Ucraina', category: 'minor', strength: 61,
    colors: ['#0057b8', '#ffd500', '#fff', '#111', '#1e3a8a'],
    cities: ['Kiev', 'Charkov', 'Odessa', 'Dnipropetrovsk', 'Doneck', 'Zaporizhzhia', 'Leopoli', 'Mykolaïv', 'Poltava', 'Vinnytsia', 'Chernivtsi', 'Zhytomyr', 'Ternopil', 'Kherson', 'Čerkasy', 'Rivne'],
    clubPatterns: ['Dinamo {city}', 'Šachtar {city}', 'Zorja {city}', 'Volyn {city}', 'Karpaty {city}', 'Kryvbas {city}'],
    stadiumPatterns: ['Stadio {city}', 'Arena {city}', 'Olympic di {city}'],
    leagueNames: ['Premier Liha', 'Persha Liha'],
  },
  {
    iso: 'CZ', name: 'Rep. Ceca', category: 'minor', strength: 64,
    colors: ['#d7141a', '#11457e', '#fff', '#f5b800', '#111'],
    cities: ['Praga', 'Brno', 'Ostrava', 'Pilsen', 'Liberec', 'Olomouc', 'Ústí nad Labem', 'Hradec Králové', 'Pardubice', 'Zlín', 'Karviná', 'Teplice', 'Jablonec', 'Budějovice', 'Příbram', 'Bohemia'],
    clubPatterns: ['Slavia {city}', 'Sparta {city}', 'Viktoria {city}', 'Baník {city}', 'Slovan {city}', 'Sigma {city}'],
    stadiumPatterns: ['Generali Česká {city}', 'Stadio {city}', 'Arena {city}'],
    leagueNames: ['Fortuna Liga', 'Fortuna Národní Liga'],
  },
  {
    iso: 'PL', name: 'Polonia', category: 'minor', strength: 68,
    colors: ['#dc143c', '#fff', '#f5b800', '#1e3a8a', '#111'],
    cities: ['Varsavia', 'Cracovia', 'Lodz', 'Breslavia', 'Poznań', 'Danzica', 'Szczecin', 'Bytom', 'Zabrze', 'Katowice', 'Białystok', 'Częstochowa', 'Lublino', 'Toruń', 'Rzeszów', 'Kielce'],
    clubPatterns: ['Legia {city}', 'Wisła {city}', 'Lech {city}', 'Śląsk {city}', 'Jagiellonia {city}', 'Górnik {city}'],
    stadiumPatterns: ['PGE Narodowy {city}', 'Stadion {city}', 'Arena {city}'],
    leagueNames: ['Ekstraklasa', 'I liga'],
  },
  {
    iso: 'DK', name: 'Danimarca', category: 'minor', strength: 66,
    colors: ['#c60c30', '#fff', '#1b458f', '#f5b800', '#111'],
    cities: ['Copenaghen', 'Aarhus', 'Odense', 'Aalborg', 'Esbjerg', 'Randers', 'Silkeborg', 'Herning', 'Viborg', 'Sønderborg', 'Vejle', 'Horsens', 'Lyngby', 'Nordsjælland', 'Brøndby', 'Fredericia'],
    clubPatterns: ['FC {city}', 'Brøndby {city}', 'AGF {city}', 'AaB {city}', 'OB {city}', 'SønderjyskE {city}'],
    stadiumPatterns: ['Parken {city}', 'Stadio {city}', 'Arena {city}'],
    leagueNames: ['Superligaen', '1. Division'],
  },
  {
    iso: 'SE', name: 'Svezia', category: 'minor', strength: 68,
    colors: ['#ffcd00', '#006aa7', '#fff', '#111', '#1e3a8a'],
    cities: ['Stoccolma', 'Goteborg', 'Malmo', 'Uppsala', 'Linköping', 'Örebro', 'Helsingborg', 'Norrköping', 'Halmstad', 'Växjö', 'Kalmar', 'Borås', 'Gävle', 'Sundsvall', 'Östersund', 'Varberg'],
    clubPatterns: ['IFK {city}', 'Djurgården {city}', 'AIK {city}', 'Hammarby {city}', 'Malmö FF {city}', 'Elfsborg {city}'],
    stadiumPatterns: ['Friends Arena {city}', 'Stadium {city}', 'Guldfågeln {city}'],
    leagueNames: ['Allsvenskan', 'Superettan'],
  },
  {
    iso: 'NO', name: 'Norvegia', category: 'minor', strength: 62,
    colors: ['#ba0c2f', '#00205b', '#fff', '#f5b800', '#111'],
    cities: ['Oslo', 'Bergen', 'Trondheim', 'Stavanger', 'Drammen', 'Kristiansand', 'Fredrikstad', 'Tromsø', 'Molde', 'Bodø', 'Haugesund', 'Ålesund', 'Sandefjord', 'Sarpsborg', 'Lillestrøm', 'HamKam'],
    clubPatterns: ['Rosenborg {city}', 'Brann {city}', 'Viking {city}', 'Molde FK {city}', 'Bodø/Glimt {city}', 'Lillestrøm {city}'],
    stadiumPatterns: ['Lerkendal {city}', 'Stadio {city}', 'Arena {city}'],
    leagueNames: ['Eliteserien', 'OBOS-ligaen'],
  },
  {
    iso: 'SA', name: 'Arabia Saudita', category: 'minor', strength: 66,
    colors: ['#006c35', '#fff', '#f5b800', '#111', '#1e3a8a'],
    cities: ['Riad', 'Gedda', 'Dammam', 'Mecca', 'Medina', 'Ta\'if', 'Tabuk', 'Abha', 'Buraydah', 'Khamis Mushait', 'Al Khobar', 'Hail', 'Jubail', 'Najran', 'Yanbu', 'Al Ahsa'],
    clubPatterns: ['Al-Hilal {city}', 'Al-Nassr {city}', 'Al-Ittihad {city}', 'Al-Ahli {city}', 'Al-Shabab {city}', 'Al-Fateh {city}'],
    stadiumPatterns: ['King Fahd {city}', 'Arena {city}', 'Stadium {city}'],
    leagueNames: ['Saudi Pro League', 'Saudi First Division'],
  },
  {
    iso: 'KR', name: 'Corea del Sud', category: 'minor', strength: 62,
    colors: ['#cd2e3a', '#0047a0', '#fff', '#f5b800', '#111'],
    cities: ['Seul', 'Busan', 'Incheon', 'Daegu', 'Daejeon', 'Gwangju', 'Suwon', 'Ulsan', 'Jeonju', 'Changwon', 'Seongnam', 'Pohang', 'Jeju', 'Gangneung', 'Ansan', 'Cheongju'],
    clubPatterns: ['FC {city}', 'Jeonbuk {city}', 'Ulsan {city}', 'Suwon Samsung {city}', 'Pohang Steelers {city}', 'Gangwon FC {city}'],
    stadiumPatterns: ['Seoul World Cup {city}', 'Stadium {city}', 'Arena {city}'],
    leagueNames: ['K League 1', 'K League 2'],
  },
];

export const NATION_STRENGTHS: Record<string, number> = Object.fromEntries(
  NATION_LAYOUTS.map(n => [n.iso, n.strength]),
);

export const NATIONAL_CUP_NAMES: Record<string, string> = {
  GB: 'FA Cup', IT: 'Coppa Italia', ES: 'Copa del Rey', FR: 'Coupe de France',
  DE: 'DFB-Pokal', PT: 'Taça de Portugal', NL: 'KNVB Beker', BR: 'Copa do Brasil',
  AR: 'Copa Argentina', US: 'US Open Cup', JP: "Emperor's Cup", TR: 'Türkiye Kupası',
  MX: 'Copa MX', CH: 'Schweizer Cup', AT: 'ÖFB-Cup', GR: 'Kúpello Elládas',
  RU: 'Kubok Rossii', UA: 'Kubok Ukrainy', CZ: 'Pohár FAČR', PL: 'Puchar Polski',
  DK: 'DBU Pokalen', SE: 'Svenska Cupen', NO: 'NM-Cupen', SA: "King's Cup",
  KR: 'Korean FA Cup',
};

export function nationalCupId(iso: string): string {
  return `ncup_${iso.toLowerCase()}`;
}

export function nationalCupName(iso: string): string {
  return NATIONAL_CUP_NAMES[iso] ?? `Coppa ${iso}`;
}

/** D1 first, then lower tiers by reputation. Size is a power of two (8/16/32). */
export function pickNationalCupClubs(clubs: FootClub[], country: string): string[] {
  const nation = NATION_LAYOUTS.find(n => n.iso === country);
  const target = nation?.category === 'flagship' ? 32 : 16;
  const ranked = clubs
    .filter(c => c.country === country)
    .sort((a, b) => a.tier - b.tier || b.reputation - a.reputation);
  if (ranked.length < 4) return [];
  let n = Math.min(target, ranked.length);
  n = 2 ** Math.floor(Math.log2(n));
  if (n < 4) return [];
  return ranked.slice(0, n).map(c => c.id);
}

/* -------------------------------------------------------------------------
 *  HAND-WRITTEN FLAGSHIP TOP DIVISIONS
 *  ---------------------------------------------------------------------- */

const FLAGSHIP_SPECS: LeagueSpec[] = [
  {
    id: 'premier', name: 'Premier League', shortName: 'PL', country: 'GB', tier: 1,
    clubs: [
      { name: 'Manchester United', short: 'MUN', city: 'Manchester', color: '#da291c', stadium: 'Old Trafford', cap: 74310, reputation: 90, budget: 150_000_000 },
      { name: 'Manchester City', short: 'MCI', city: 'Manchester', color: '#6cabdd', stadium: 'Etihad Stadium', cap: 53400, reputation: 92, budget: 180_000_000 },
      { name: 'Liverpool', short: 'LIV', city: 'Liverpool', color: '#c8102e', stadium: 'Anfield', cap: 61276, reputation: 89, budget: 140_000_000 },
      { name: 'Chelsea', short: 'CHE', city: 'Londra', color: '#034694', stadium: 'Stamford Bridge', cap: 40343, reputation: 84, budget: 130_000_000 },
      { name: 'Arsenal', short: 'ARS', city: 'Londra', color: '#ef0107', stadium: 'Emirates Stadium', cap: 60704, reputation: 85, budget: 120_000_000 },
      { name: 'Tottenham Hotspur', short: 'TOT', city: 'Londra', color: '#132257', stadium: 'Tottenham Hotspur Stadium', cap: 62850, reputation: 82, budget: 100_000_000 },
      { name: 'Newcastle United', short: 'NEW', city: 'Newcastle', color: '#241f20', stadium: 'St James Park', cap: 52305, reputation: 80, budget: 110_000_000 },
      { name: 'Aston Villa', short: 'AVL', city: 'Birmingham', color: '#670e36', stadium: 'Villa Park', cap: 42640, reputation: 78, budget: 85_000_000 },
      { name: 'West Ham United', short: 'WHU', city: 'Londra', color: '#7a263c', stadium: 'London Stadium', cap: 62500, reputation: 74, budget: 65_000_000 },
      { name: 'Brighton & Hove Albion', short: 'BHA', city: 'Brighton', color: '#0057b8', stadium: 'Amex Stadium', cap: 31800, reputation: 73, budget: 60_000_000 },
      { name: 'Wolverhampton Wanderers', short: 'WOL', city: 'Wolverhampton', color: '#fdb913', stadium: 'Molineux', cap: 32050, reputation: 70, budget: 45_000_000 },
      { name: 'Everton', short: 'EVE', city: 'Liverpool', color: '#003399', stadium: 'Goodison Park', cap: 39414, reputation: 72, budget: 50_000_000 },
      { name: 'Nottingham Forest', short: 'NFO', city: 'Nottingham', color: '#dd0000', stadium: 'City Ground', cap: 30445, reputation: 68, budget: 40_000_000 },
      { name: 'Brentford', short: 'BRE', city: 'Londra', color: '#d4002c', stadium: 'Gtech Community Stadium', cap: 17250, reputation: 67, budget: 35_000_000 },
      { name: 'Fulham', short: 'FUL', city: 'Londra', color: '#ffffff', stadium: 'Craven Cottage', cap: 22384, reputation: 65, budget: 30_000_000 },
      { name: 'Crystal Palace', short: 'CRY', city: 'Londra', color: '#1b458f', stadium: 'Selhurst Park', cap: 25486, reputation: 66, budget: 32_000_000 },
      { name: 'AFC Bournemouth', short: 'BOU', city: 'Bournemouth', color: '#da291c', stadium: 'Vitality Stadium', cap: 11307, reputation: 64, budget: 28_000_000 },
      { name: 'Ipswich Town', short: 'IPS', city: 'Ipswich', color: '#0044aa', stadium: 'Portman Road', cap: 30311, reputation: 62, budget: 22_000_000 },
      { name: 'Southampton FC', short: 'SOU', city: 'Southampton', color: '#d71920', stadium: 'St Mary\'s Stadium', cap: 32384, reputation: 63, budget: 25_000_000 },
      { name: 'Leicester City', short: 'LEI', city: 'Leicester', color: '#003090', stadium: 'King Power Stadium', cap: 32312, reputation: 68, budget: 38_000_000 },
    ],
  },
  {
    id: 'serie_a', name: 'Serie A', shortName: 'SA', country: 'IT', tier: 1,
    clubs: [
      { name: 'Inter', short: 'INT', city: 'Milano', color: '#0068a8', stadium: 'Stadio Giuseppe Meazza', cap: 75817, reputation: 92, budget: 165_000_000 },
      { name: 'AC Milan', short: 'MIL', city: 'Milano', color: '#e2001a', stadium: 'Stadio Giuseppe Meazza', cap: 75817, reputation: 88, budget: 140_000_000 },
      { name: 'Juventus FC', short: 'JUV', city: 'Torino', color: '#000000', stadium: 'Allianz Stadium', cap: 41507, reputation: 89, budget: 135_000_000 },
      { name: 'Como 1907', short: 'COM', city: 'Como', color: '#0057b8', stadium: 'Stadio Giuseppe Sinigaglia', cap: 13602, reputation: 70, budget: 80_000_000 },
      { name: 'AS Roma', short: 'ROM', city: 'Roma', color: '#92111c', stadium: 'Stadio Olimpico', cap: 70634, reputation: 82, budget: 110_000_000 },
      { name: 'SSC Napoli', short: 'NAP', city: 'Napoli', color: '#12a0d3', stadium: 'Stadio Diego Armando Maradona', cap: 54726, reputation: 84, budget: 120_000_000 },
      { name: 'Atalanta BC', short: 'ATA', city: 'Bergamo', color: '#1e3a8a', stadium: 'Gewiss Stadium', cap: 24950, reputation: 81, budget: 100_000_000 },
      { name: 'ACF Fiorentina', short: 'FIO', city: 'Firenze', color: '#7c2d8c', stadium: 'Stadio Artemio Franchi', cap: 43147, reputation: 78, budget: 85_000_000 },
      { name: 'Bologna FC', short: 'BOL', city: 'Bologna', color: '#b0202c', stadium: 'Stadio Renato Dall\'Ara', cap: 36462, reputation: 74, budget: 60_000_000 },
      { name: 'SS Lazio', short: 'LAZ', city: 'Roma', color: '#5ec2ff', stadium: 'Stadio Olimpico', cap: 70634, reputation: 79, budget: 70_000_000 },
      { name: 'Parma Calcio', short: 'PAR', city: 'Parma', color: '#ffce00', stadium: 'Stadio Ennio Tardini', cap: 22352, reputation: 69, budget: 45_000_000 },
      { name: 'US Sassuolo', short: 'SAS', city: 'Sassuolo', color: '#0a6e3a', stadium: 'Mapei Stadium', cap: 21584, reputation: 68, budget: 40_000_000 },
      { name: 'Genoa CFC', short: 'GEN', city: 'Genova', color: '#c62828', stadium: 'Stadio Luigi Ferraris', cap: 36599, reputation: 67, budget: 38_000_000 },
      { name: 'Udinese Calcio', short: 'UDI', city: 'Udine', color: '#000000', stadium: 'Bluenergy Stadium', cap: 25144, reputation: 66, budget: 35_000_000 },
      { name: 'Torino FC', short: 'TOR', city: 'Torino', color: '#8b1a1a', stadium: 'Stadio Olimpico Grande Torino', cap: 28140, reputation: 68, budget: 32_000_000 },
      { name: 'Cagliari Calcio', short: 'CAG', city: 'Cagliari', color: '#b0202c', stadium: 'Unipol Domus', cap: 16416, reputation: 65, budget: 28_000_000 },
      { name: 'Venezia FC', short: 'VEN', city: 'Venezia', color: '#fca311', stadium: 'Stadio Pier Luigi Penzo', cap: 11150, reputation: 63, budget: 22_000_000 },
      { name: 'US Lecce', short: 'LEC', city: 'Lecce', color: '#ffde17', stadium: 'Stadio Via del Mare', cap: 31559, reputation: 62, budget: 18_000_000 },
      { name: 'Frosinone Calcio', short: 'FRO', city: 'Frosinone', color: '#fde100', stadium: 'Stadio Benito Stirpe', cap: 16227, reputation: 60, budget: 15_000_000 },
      { name: 'AC Monza', short: 'MON', city: 'Monza', color: '#e2001a', stadium: 'U-Power Stadium', cap: 16917, reputation: 61, budget: 16_000_000 },
    ],
  },
  {
    id: 'laliga', name: 'LaLiga', shortName: 'LL', country: 'ES', tier: 1,
    clubs: [
      { name: 'Real Madrid', short: 'RMA', city: 'Madrid', color: '#febd11', stadium: 'Santiago Bernabéu', cap: 81044, reputation: 94, budget: 180_000_000 },
      { name: 'Atlético Madrid', short: 'ATM', city: 'Madrid', color: '#cb3524', stadium: 'Cívitas Metropolitano', cap: 70460, reputation: 86, budget: 120_000_000 },
      { name: 'FC Barcelona', short: 'FCB', city: 'Barcellona', color: '#a50044', stadium: 'Spotify Camp Nou', cap: 99354, reputation: 91, budget: 150_000_000 },
      { name: 'Sevilla FC', short: 'SEV', city: 'Siviglia', color: '#d10026', stadium: 'Ramón Sánchez-Pizjuán', cap: 43883, reputation: 78, budget: 65_000_000 },
      { name: 'Real Sociedad', short: 'RSO', city: 'San Sebastián', color: '#0067b1', stadium: 'Reale Arena', cap: 40000, reputation: 77, budget: 60_000_000 },
      { name: 'Villarreal CF', short: 'VIL', city: 'Villarreal', color: '#ffe667', stadium: 'Estadio de la Cerámica', cap: 23500, reputation: 76, budget: 55_000_000 },
      { name: 'Real Betis', short: 'BET', city: 'Siviglia', color: '#0bb564', stadium: 'Benito Villamarín', cap: 60721, reputation: 74, budget: 50_000_000 },
      { name: 'Athletic Club', short: 'ATH', city: 'Bilbao', color: '#ee2523', stadium: 'San Mamés', cap: 53289, reputation: 75, budget: 48_000_000 },
      { name: 'Valencia CF', short: 'VAL', city: 'Valencia', color: '#b01f24', stadium: 'Mestalla', cap: 49430, reputation: 72, budget: 40_000_000 },
      { name: 'Celta de Vigo', short: 'CEL', city: 'Vigo', color: '#8ec3ff', stadium: 'Abanca Balaídos', cap: 29000, reputation: 70, budget: 35_000_000 },
      { name: 'CA Osasuna', short: 'OSA', city: 'Pamplona', color: '#d91a2a', stadium: 'El Sadar', cap: 23576, reputation: 68, budget: 30_000_000 },
      { name: 'Girona FC', short: 'GIR', city: 'Girona', color: '#cd2026', stadium: 'Montilivi', cap: 14624, reputation: 72, budget: 45_000_000 },
      { name: 'RCD Mallorca', short: 'MLL', city: 'Palma', color: '#a4021f', stadium: 'Son Moix', cap: 23142, reputation: 65, budget: 22_000_000 },
      { name: 'Rayo Vallecano', short: 'RAY', city: 'Madrid', color: '#e2001a', stadium: 'Campo de Vallecas', cap: 14708, reputation: 63, budget: 18_000_000 },
      { name: 'Getafe CF', short: 'GET', city: 'Getafe', color: '#014624', stadium: 'Coliseum Alfonso Pérez', cap: 16500, reputation: 62, budget: 16_000_000 },
      { name: 'UD Las Palmas', short: 'LPA', city: 'Las Palmas', color: '#ffdd00', stadium: 'Estadio Gran Canaria', cap: 32400, reputation: 64, budget: 20_000_000 },
      { name: 'Deportivo Alavés', short: 'ALA', city: 'Vitoria-Gasteiz', color: '#0046a6', stadium: 'Mendizorroza', cap: 19840, reputation: 61, budget: 15_000_000 },
      { name: 'CD Leganés', short: 'LEG', city: 'Leganés', color: '#1b5e9b', stadium: 'Estadio Municipal de Butarque', cap: 12450, reputation: 59, budget: 12_000_000 },
      { name: 'RCD Espanyol', short: 'ESP', city: 'Barcellona', color: '#1c8cdc', stadium: 'RCDE Stadium', cap: 40000, reputation: 66, budget: 28_000_000 },
      { name: 'Real Valladolid', short: 'VLL', city: 'Valladolid', color: '#7b2d8b', stadium: 'Estadio José Zorrilla', cap: 27618, reputation: 60, budget: 14_000_000 },
    ],
  },
  {
    id: 'bundesliga', name: 'Bundesliga', shortName: 'BL', country: 'DE', tier: 1,
    clubs: [
      { name: 'Bayern München', short: 'BAY', city: 'Monaco', color: '#dc052d', stadium: 'Allianz Arena', cap: 75024, reputation: 93, budget: 170_000_000 },
      { name: 'Borussia Dortmund', short: 'BVB', city: 'Dortmund', color: '#fde100', stadium: 'Signal Iduna Park', cap: 81365, reputation: 86, budget: 110_000_000 },
      { name: 'RB Leipzig', short: 'RBL', city: 'Lipsia', color: '#dd0741', stadium: 'Red Bull Arena', cap: 47069, reputation: 84, budget: 100_000_000 },
      { name: 'Bayer Leverkusen', short: 'B04', city: 'Leverkusen', color: '#e32221', stadium: 'BayArena', cap: 30210, reputation: 88, budget: 120_000_000 },
      { name: 'Eintracht Frankfurt', short: 'SGE', city: 'Francoforte', color: '#e1000f', stadium: 'Deutsche Bank Park', cap: 51500, reputation: 80, budget: 75_000_000 },
      { name: 'VfB Stuttgart', short: 'VFB', city: 'Stoccarda', color: '#e32219', stadium: 'MHP Arena', cap: 60449, reputation: 79, budget: 70_000_000 },
      { name: 'Borussia Mönchengladbach', short: 'BMG', city: 'Mönchengladbach', color: '#000000', stadium: 'Borussia-Park', cap: 54057, reputation: 74, budget: 50_000_000 },
      { name: 'VfL Wolfsburg', short: 'WOB', city: 'Wolfsburg', color: '#65a739', stadium: 'Volkswagen Arena', cap: 30000, reputation: 73, budget: 55_000_000 },
      { name: 'SC Freiburg', short: 'SCF', city: 'Friburgo', color: '#cc0000', stadium: 'Europa-Park Stadion', cap: 34700, reputation: 75, budget: 48_000_000 },
      { name: 'TSG Hoffenheim', short: 'TSG', city: 'Sinsheim', color: '#1c63b7', stadium: 'PreZero Arena', cap: 30150, reputation: 72, budget: 42_000_000 },
      { name: 'Werder Bremen', short: 'SVW', city: 'Brema', color: '#1d9053', stadium: 'Weserstadion', cap: 42100, reputation: 70, budget: 38_000_000 },
      { name: 'FC Augsburg', short: 'FCA', city: 'Augusta', color: '#ba3733', stadium: 'WWK Arena', cap: 30660, reputation: 68, budget: 30_000_000 },
      { name: 'Mainz 05', short: 'M05', city: 'Magonza', color: '#ed1c24', stadium: 'Mewa Arena', cap: 33405, reputation: 67, budget: 28_000_000 },
      { name: 'FC Union Berlin', short: 'FCU', city: 'Berlino', color: '#d4011d', stadium: 'Stadion An der Alten Försterei', cap: 22012, reputation: 71, budget: 35_000_000 },
      { name: 'FC Köln', short: 'KOE', city: 'Colonia', color: '#ed1c24', stadium: 'RheinEnergieStadion', cap: 50000, reputation: 69, budget: 32_000_000 },
      { name: 'FC Heidenheim', short: 'FCH', city: 'Heidenheim', color: '#e2001a', stadium: 'Voith-Arena', cap: 15000, reputation: 65, budget: 22_000_000 },
    ],
  },
  {
    id: 'ligue1', name: 'Ligue 1', shortName: 'L1', country: 'FR', tier: 1,
    clubs: [
      { name: 'Paris Saint-Germain', short: 'PSG', city: 'Parigi', color: '#004170', stadium: 'Parc des Princes', cap: 47929, reputation: 90, budget: 200_000_000 },
      { name: 'Olympique Marseille', short: 'OM', city: 'Marsiglia', color: '#2faee0', stadium: 'Orange Vélodrome', cap: 67394, reputation: 80, budget: 80_000_000 },
      { name: 'Olympique Lyonnais', short: 'OL', city: 'Lione', color: '#1e3a8a', stadium: 'Groupama Stadium', cap: 59186, reputation: 78, budget: 75_000_000 },
      { name: 'AS Monaco', short: 'ASM', city: 'Monaco', color: '#e32219', stadium: 'Stade Louis II', cap: 18523, reputation: 79, budget: 85_000_000 },
      { name: 'LOSC Lille', short: 'LIL', city: 'Lilla', color: '#d52b1e', stadium: 'Stade Pierre-Mauroy', cap: 50186, reputation: 76, budget: 60_000_000 },
      { name: 'Stade Rennais', short: 'REN', city: 'Rennes', color: '#e20613', stadium: 'Roazhon Park', cap: 29778, reputation: 74, budget: 55_000_000 },
      { name: 'OGC Nice', short: 'NIC', city: 'Nizza', color: '#e32219', stadium: 'Allianz Riviera', cap: 35624, reputation: 73, budget: 50_000_000 },
      { name: 'RC Lens', short: 'RCL', city: 'Lens', color: '#ed1c24', stadium: 'Stade Bollaert-Delelis', cap: 38279, reputation: 75, budget: 52_000_000 },
      { name: 'FC Nantes', short: 'NAN', city: 'Nantes', color: '#fde100', stadium: 'Stade de la Beaujoire', cap: 35322, reputation: 68, budget: 30_000_000 },
      { name: 'Montpellier HSC', short: 'MHS', city: 'Montpellier', color: '#e56b1f', stadium: 'Stade de la Mosson', cap: 32900, reputation: 67, budget: 28_000_000 },
      { name: 'Stade Brestois', short: 'BRE', city: 'Brest', color: '#e20613', stadium: 'Stade Francis-Le Blé', cap: 15931, reputation: 66, budget: 25_000_000 },
      { name: 'Toulouse FC', short: 'TFC', city: 'Tolosa', color: '#a63391', stadium: 'Stadium de Toulouse', cap: 33150, reputation: 65, budget: 24_000_000 },
      { name: 'RC Strasbourg', short: 'RCS', city: 'Strasburgo', color: '#0067b1', stadium: 'Stade de la Meinau', cap: 26109, reputation: 64, budget: 22_000_000 },
      { name: 'Stade de Reims', short: 'SDR', city: 'Reims', color: '#e20613', stadium: 'Stade Auguste-Delaune', cap: 21684, reputation: 63, budget: 20_000_000 },
      { name: 'Le Havre AC', short: 'HAC', city: 'Le Havre', color: '#0057b8', stadium: 'Stade Océane', cap: 25178, reputation: 62, budget: 18_000_000 },
      { name: 'AJ Auxerre', short: 'AUX', city: 'Auxerre', color: '#0057b8', stadium: 'Stade de l\'Abbé-Deschamps', cap: 18541, reputation: 60, budget: 15_000_000 },
    ],
  },
];

/* -------------------------------------------------------------------------
 *  DIVISION & CLUB SEEDING
 *  ---------------------------------------------------------------------- */

export interface ClubSeed {
  name: string;
  short: string;
  city: string;
  color: string;
  stadium: string;
  cap: number;
  reputation: number;
  budget: number;
  foundedYear: number;
}

export interface DivisionSpec {
  id: string;
  name: string;
  country: string;
  tier: number;
  category: NationCategory;
  seeds: ClubSeed[];
}

const D1_CATEGORY: Record<string, NationCategory> = Object.fromEntries(
  NATION_LAYOUTS.map(n => [n.iso, n.category]),
);

/** Squad depth ladder — lower divisions are skeleton-staffed on purpose. */
export function squadSize(tier: number, category: NationCategory): number {
  if (tier === 1) return category === 'flagship' ? 16 : category === 'major' ? 12 : 10;
  if (tier === 2) return 6;
  return 5;
}

function staffCount(tier: number, category: NationCategory): number {
  if (tier === 1) return category === 'flagship' ? 4 : 2;
  return 1;
}

const POS_BY_SIZE: Record<number, FootPosition[]> = {
  20: ['GK','GK','RB','CB','CB','CB','LB','CDM','CM','CM','CAM','RW','LW','ST','ST','CF','CDM','LB','GK','CB'],
  18: ['GK','GK','RB','CB','CB','CB','LB','CDM','CM','CM','CAM','RW','LW','ST','ST','CF','CDM','GK'],
  16: ['GK','GK','RB','CB','CB','CB','LB','CDM','CM','CM','CAM','RW','LW','ST','ST','CF'],
  12: ['GK','RB','CB','CB','LB','CDM','CM','CM','CAM','RW','LW','ST'],
  10: ['GK','RB','CB','CB','LB','CM','CM','RW','LW','ST'],
  8: ['GK','CB','CB','RB','CM','CM','LW','ST'],
  6: ['GK','CB','CB','CM','RW','ST'],
  5: ['GK','CB','CM','LW','ST'],
};

function renderTemplate(pattern: string, city: string): string {
  return pattern.replaceAll('{city}', city);
}

/** Map coarse real-squad roles (G/D/M/F, apps-ordered) to engine positions. */
const REAL_D_SEQ: FootPosition[] = ['CB', 'CB', 'RB', 'LB', 'CB', 'RB', 'LB', 'CB'];
const REAL_M_SEQ: FootPosition[] = ['CM', 'CDM', 'CM', 'CAM', 'CM', 'CDM', 'CAM', 'CM'];
const REAL_F_SEQ: FootPosition[] = ['ST', 'LW', 'RW', 'ST', 'CF', 'LW', 'RW', 'ST'];

function mapRealSquadPositions(real: RealSquadPlayer[], size: number): FootPosition[] {
  let di = 0, mi = 0, fi = 0;
  const out: FootPosition[] = real.slice(0, size).map(r => {
    if (r.pos === 'G') return 'GK' as FootPosition;
    if (r.pos === 'D') return REAL_D_SEQ[di++ % REAL_D_SEQ.length];
    if (r.pos === 'M') return REAL_M_SEQ[mi++ % REAL_M_SEQ.length];
    return REAL_F_SEQ[fi++ % REAL_F_SEQ.length];
  });
  const fallback = POS_BY_SIZE[size] ?? POS_BY_SIZE[10];
  while (out.length < size) out.push(fallback[out.length] ?? 'CM');
  return out;
}

function deriveLeagueShort(leagueName: string): string {
  const words = leagueName.split(/\s+/).filter(w => w.toLowerCase() !== 'de' && w.toLowerCase() !== 'la' && w.toLowerCase() !== 'liga' && w.toLowerCase() !== 'league');
  return words.slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || leagueName.slice(0, 2).toUpperCase();
}

/** Deterministic procedural club seeds for one division.
 *  Real-world SoccerWiki names fill the first slots; procedural patterns
 *  cover whatever the real pool cannot. */
function seedDivision(rng: Rng, nation: NationLayout, tier: number, clubCount: number, cityOffset: number, real: SoccerWikiClub[] = []): ClubSeed[] {
  const seeds: ClubSeed[] = [];
  const usedShorts = new Set<string>();
  const usedNames = new Set<string>();
  const strength = nation.strength;
  const tierDrop = (tier - 1) * 13;
  const stadPool = SOCCERWIKI_STADIUMS[nation.iso] ?? [];
  for (let i = 0; i < clubCount; i++) {
    const city = nation.cities[(i + cityOffset) % nation.cities.length];
    const sw = real[i];
    const pattern = nation.clubPatterns[i % nation.clubPatterns.length];
    const name = sw && !usedNames.has(sw.name)
      ? sw.name
      : renderTemplate(pattern, city).replaceAll('Siviglia', 'Siviglia');
    usedNames.add(name);
    const wantedShort = sw ? sw.short.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) : '';
    const baseShort = wantedShort || city.slice(0, 3).toUpperCase();
    let short = baseShort;
    let k = 1;
    while (usedShorts.has(short)) short = `${baseShort}${k++}`;
    usedShorts.add(short);

    const repBump = i < 3 ? rng.int(4, 8) : i > 12 ? rng.int(-5, -1) : rng.int(-3, 2);
    const reputation = clamp(strength - tierDrop + repBump + rng.int(-4, 3), 28, 95);
    const year = rng.int(1895, 2015);
    const baseCap = tier === 1 ? 26000 + reputation * 500 : tier === 2 ? 9000 + reputation * 140 : 4200 + reputation * 70;
    const cap = clamp(Math.round(baseCap + rng.int(-2500, 3500)), 5200, 103000);
    const budget = tier === 1
      ? clamp(Math.round(Math.pow(reputation / 60, 3.2) * 62_000_000 * rng.float(0.75, 1.25)), 6_000_000, 165_000_000)
      : tier === 2
        ? clamp(Math.round(Math.pow(reputation / 60, 3) * 18_000_000 * rng.float(0.7, 1.2)), 1_800_000, 40_000_000)
        : clamp(Math.round(Math.pow(reputation / 60, 2.8) * 7_000_000 * rng.float(0.7, 1.2)), 600_000, 14_000_000);
    seeds.push({
      name, short, city: nation.cities[i % nation.cities.length] !== city ? city : city, color: nation.colors[i % nation.colors.length],
      stadium: stadPool.length > 0 ? stadPool[(i + cityOffset) % stadPool.length] : renderTemplate(nation.stadiumPatterns[i % nation.stadiumPatterns.length], city),
      cap, reputation, budget, foundedYear: year,
    });
  }
  return seeds;
}

function buildDivisionSpecs(rng: Rng): DivisionSpec[] {
  const specs: DivisionSpec[] = [];
  const realTaken = new Map<string, number>();
  for (const nation of NATION_LAYOUTS) {
    const flagship = FLAGSHIP_SPECS.find(f => f.country === nation.iso);
    const maxTier = nation.category === 'major' || nation.category === 'flagship' ? 3 : 2;
    for (let tier = 1; tier <= maxTier; tier++) {
      const leagueName = nation.leagueNames[tier - 1] ?? `${nation.leagueNames[0]} ${tier}`;
      if (tier === 1 && flagship) {
        specs.push({
          id: flagship.id, name: flagship.name, country: nation.iso, tier: 1, category: nation.category,
          seeds: flagship.clubs.map(c => ({
            name: c.name, short: c.short, city: c.city, color: c.color, stadium: c.stadium,
            cap: c.cap, reputation: c.reputation, budget: c.budget, foundedYear: rng.int(1888, 1905),
          })),
        });
        continue;
      }
      const id = `${nation.iso}_d${tier}`;
      const clubCount = tier === 1 ? 16 : tier === 2 ? 14 : 12;
      const pool = SOCCERWIKI_CLUBS[nation.iso] ?? [];
      const taken = realTaken.get(nation.iso) ?? 0;
      const real = pool.slice(taken, taken + clubCount);
      realTaken.set(nation.iso, taken + real.length);
      const seeds = seedDivision(rng, nation, tier, clubCount, (tier - 1) * 5, real);
      specs.push({ id, name: leagueName, country: nation.iso, tier, category: nation.category, seeds });
    }
  }
  return specs;
}

/* -------------------------------------------------------------------------
 *  PLAYER / STAFF GENERATION
 *  ---------------------------------------------------------------------- */

const STAFF_ROLES: FootStaffMember['role'][] = ['assistant', 'fitness', 'gk_coach', 'scout', 'analyst', 'physio', 'youth_head'];

function randomBirthdate(rng: Rng, age: number, today = DEFAULT_SEASON_START): string {
  const todayDate = new Date(today + 'T00:00:00Z');
  const year = todayDate.getUTCFullYear() - age;
  const month = rng.int(1, 12);
  const day = rng.int(1, 28);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function rollOverall(rng: Rng, reputation: number, tier: number, slot: number): number {
  const base = 50 + (4 - tier) * 7 + (reputation - 60) * 0.25;
  const starBoost = rng.bool(0.12) ? rng.int(4, 8) : 0;
  const variance = rng.normal(0, 5);
  const slotAdj = slot < 11 ? 4 : slot < 16 ? -2 : -4;
  const v = Math.round(base + starBoost + variance + slotAdj);
  return clamp(v, 42, 92);
}

function deriveSkills(rng: Rng, overall: number, pos: FootPosition): FootSkills {
  const mk = (base: number): number => clamp(Math.round(base + rng.normal(0, 4)), 30, 99);
  const goff = (m: number): number => mk(overall + m);
  switch (pos) {
    case 'GK':
      return { pace: mk(overall - 10), shooting: mk(15), passing: mk(overall - 10), dribbling: mk(overall - 10), defending: goff(2), physical: goff(2) };
    case 'CB': case 'LB': case 'RB': case 'LWB': case 'RWB':
      return { pace: goff(-2), shooting: mk(overall - 12), passing: mk(overall - 6), dribbling: mk(overall - 7), defending: goff(2), physical: goff(3) };
    case 'CDM': case 'CM':
      return { pace: mk(overall - 4), shooting: mk(overall - 8), passing: goff(2), dribbling: mk(overall - 2), defending: goff(1), physical: goff(0) };
    case 'CAM':
      return { pace: mk(overall - 2), shooting: mk(overall - 1), passing: goff(3), dribbling: goff(2), defending: mk(overall - 15), physical: mk(overall - 6) };
    case 'RW': case 'LW': case 'RM': case 'LM':
      return { pace: goff(2), shooting: mk(overall - 2), passing: mk(overall - 1), dribbling: goff(3), defending: mk(overall - 12), physical: mk(overall - 5) };
    case 'ST': case 'CF':
      return { pace: goff(1), shooting: goff(3), passing: mk(overall - 9), dribbling: mk(overall - 3), defending: mk(overall - 18), physical: goff(2) };
    default:
      return { pace: mk(overall), shooting: mk(overall), passing: mk(overall), dribbling: mk(overall), defending: mk(overall), physical: mk(overall) };
  }
}

export function deriveValue(overall: number, potential: number, age: number, contractUntilYear: number, currentYear: number): number {
  const ovrBase = Math.pow(overall / 70, 4.2);
  const potFactor = 1 + Math.max(0, (potential - overall) / 100) * 0.8;
  const ageFactor =
    age <= 20 ? 1.4 : age <= 23 ? 1.25 : age <= 27 ? 1.0 : age <= 30 ? 0.7 : age <= 33 ? 0.4 : 0.2;
  const yearsLeft = Math.max(0.3, contractUntilYear - currentYear);
  const contractFactor = 0.6 + 0.1 * yearsLeft;
  const value = Math.round(ovrBase * potFactor * ageFactor * contractFactor * 1_200_000);
  return clamp(value, 120_000, 220_000_000);
}

export function deriveWage(overall: number, age: number): number {
  const base = Math.pow(overall / 70, 3.4) * 220_000;
  const ageAdj = age <= 24 ? 1.1 : age <= 30 ? 1.0 : 0.7;
  return Math.round(base * ageAdj);
}

function emptyStats() {
  return { goals: 0, assists: 0, appearances: 0, minutes: 0, avgRating: 0, yellows: 0, reds: 0, injuries: 0, cleanSheets: 0 };
}

const FOREIGN_POOL = Object.keys(NAME_POOLS).filter(k => k !== 'WORLD');
const FOREIGN_MAJOR = ['IT', 'ES', 'GB', 'FR', 'DE', 'AR', 'BR', 'NL', 'PT'];

function pickRegion(country: string, rng: Rng): string {
  if (rng.bool(0.66)) return country;
  if (FOREIGN_MAJOR.includes(country)) {
    const pool = rng.bool(0.6) ? FOREIGN_MAJOR.filter(c => c !== country) : FOREIGN_POOL;
    return rng.pick(pool);
  }
  return rng.bool(0.55) ? rng.pick(FOREIGN_MAJOR) : rng.pick(FOREIGN_POOL);
}

export function generateFootballPlayer(opts: {
  position: FootPosition;
  overall?: number;
  ageRange?: [number, number];
  country: string;
  reputation?: number;
  tier?: number;
  slot?: number;
  rng: Rng;
  today?: string;
}): FootPlayer {
  const { position, country, rng, today = DEFAULT_SEASON_START } = opts;
  const tier = opts.tier ?? 2;
  const slot = opts.slot ?? 11;
  const overall = opts.overall ?? rollOverall(rng, opts.reputation ?? 60, tier, slot);
  const ageRange: [number, number] = opts.ageRange ?? (position === 'GK' ? [22, 34] : [18, 33]);
  const age = rng.int(ageRange[0], ageRange[1]);
  const birth = randomBirthdate(rng, age, today);
  const region = pickRegion(country, rng);
  const pool = NAME_POOLS[region] ?? NAME_POOLS.WORLD;
  const first = pickFirstName(rng, pool);
  const last = pickLastName(rng, pool);
  const id = uid('fp');
  const potential = overall >= 88 ? rng.int(overall, 93) : age <= 21 ? clamp(overall + rng.int(4, 14), 50, 95) : age <= 25 ? clamp(overall + rng.int(0, 6), 50, 93) : age <= 30 ? overall : clamp(overall - rng.int(0, 3), 45, 90);
  const preferredFoot: 'R' | 'L' = rng.bool(0.78) ? 'R' : 'L';
  const skills = deriveSkills(rng, overall, position);
  const contractUntil = new Date(today.slice(0,4)).getUTCFullYear() + rng.int(1, 5);
  const value = deriveValue(overall, potential, age, contractUntil, Number(today.slice(0,4)));
  const wage = deriveWage(overall, age);
  return {
    id, kind: 'football_player',
    firstName: first, lastName: last, nationality: region,
    birthDate: birth,
    heightCm: position === 'GK' ? rng.int(186, 198) : position === 'CB' || position === 'ST' ? rng.int(176, 196) : rng.int(170, 188),
    weightKg: Math.round(rng.float(70, 88)),
    form: rng.int(-2, 2), fatigue: rng.int(0, 20), morale: rng.int(55, 85), confidence: rng.int(50, 80),
    position, altPositions: [], preferredFoot,
    overall, potential,
    skills,
    advanced: emptyStats(),
    value, wage, contractUntil,
    injured: [], suspended: 0,
    seasonStats: emptyStats(),
    careerStats: emptyStats(),
    history: [],
  };
}

function generateStaff(rng: Rng, country: string, count: number): FootStaffMember[] {
  const pool = NAME_POOLS[country] ?? NAME_POOLS.WORLD;
  return STAFF_ROLES.slice(0, count).map(role => {
    const id = uid('staff');
    const first = pickFirstName(rng, pool);
    const last = pickLastName(rng, pool);
    const age = rng.int(38, 64);
    return {
      id, kind: 'staff',
      firstName: first, lastName: last, nationality: country,
      birthDate: randomBirthdate(rng, age),
      role, level: rng.int(2, 4), wage: rng.int(80_000, 400_000),
      contractUntil: rng.int(2026, 2029), specialization: role,
    };
  });
}

function defaultTactics(): FootTactics {
  return {
    formation: '4-3-3',
    starting11: [], bench: [],
    captainId: undefined,
    viceCaptainId: undefined,
    penaltyTakers: [], freeKickTakers: [], cornerTakers: [],
    style: 'balanced', pressing: 55, defensiveLine: 50, width: 50, tempo: 50, aggression: 50, riskVsResult: 0,
  };
}

/* -------------------------------------------------------------------------
 *  OBJECTIVES
 *  ---------------------------------------------------------------------- */

export function clubObjectives(tier: number, category: NationCategory): string[] {
  if (tier === 1) {
    if (category === 'flagship') return ['Vincere il campionato', 'Non eliminati agli ottavi di Champions'];
    if (category === 'major') return ['Qualificarsi alla Champions League', 'Piazzamento top 4'];
    return ['Qualificazione continentale', 'Piazzamento top 6'];
  }
  if (tier === 2) return ['Promozione', 'Crescita dei giovani'];
  return ['Salvezza', 'Mantenere la categoria'];
}

export function buildBoardExpectations(tier: number, reputation: number): BoardExpectations {
  if (tier === 1 && reputation >= 75) return {
    national: { goal: 'Vincere il campionato', priority: 'CRITICAL' },
    financial: { goal: 'Quarti di Champions League', priority: 'HIGH' },
    youth: { goal: 'Lanciare 2 giovani in prima squadra', priority: 'MEDIUM' },
  };
  if (tier === 1 && reputation >= 60) return {
    national: { goal: 'Qualificazione Champions', priority: 'HIGH' },
    financial: { goal: 'Crescita ricavi del 15%', priority: 'HIGH' },
    youth: { goal: 'Sviluppare 1 giovane promettente', priority: 'MEDIUM' },
  };
  if (tier === 1) return {
    national: { goal: 'Piazzamento top 6', priority: 'HIGH' },
    financial: { goal: 'Bilancio in pareggio', priority: 'MEDIUM' },
    youth: { goal: 'Valorizzare il vivaio', priority: 'HIGH' },
  };
  if (tier === 2) return {
    national: { goal: 'Promozione in massima serie', priority: 'CRITICAL' },
    financial: { goal: 'Stabilizzare i conti', priority: 'MEDIUM' },
    youth: { goal: 'Crescita dei giovani', priority: 'HIGH' },
  };
  return {
    national: { goal: 'Evitare la retrocessione', priority: 'CRITICAL' },
    financial: { goal: 'Ridurre il debito', priority: 'HIGH' },
    youth: { goal: 'Scouting low-cost', priority: 'LOW' },
  };
}

export function computeClubRatings(players: FootPlayer[]): ClubRatings {
  const att = players.filter(p => ['ST','CF','LW','RW','CAM'].includes(p.position));
  const mid = players.filter(p => ['CM','CDM','LM','RM'].includes(p.position));
  const def = players.filter(p => ['CB','LB','RB','GK'].includes(p.position));
  const avg = (arr: FootPlayer[]) => arr.length ? Math.round(arr.reduce((s, p) => s + p.overall, 0) / arr.length) : 50;
  const a = avg(att), m = avg(mid), d = avg(def);
  return { attack: a, midfield: m, defense: d, overall: Math.round((a + m + d) / 3) };
}

export function extractTopPlayers(players: FootPlayer[], limit: number = 5): KeyPlayer[] {
  return [...players]
    .sort((a, b) => b.overall - a.overall)
    .slice(0, limit)
    .map(p => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, position: p.position, overall: p.overall, nationality: p.nationality, age: ageFromBirth(p.birthDate) }));
}

function ageFromBirth(dob: string): number {
  const b = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--;
  return age;
}

/* -------------------------------------------------------------------------
 *  CONTINENTAL CUPS
 *  ---------------------------------------------------------------------- */

export interface ContinentalPick {
  champions: string[];
  europa: string[];
}

/**
 * Qualification slots: every nation's top D1 side plays the Champions League
 * (32); spillovers fill from the strongest nations, then the Europa League
 * (32) takes the second representatives.
 */
export function continentalQualifiers(d1Clubs: FootClub[], positionsByCountry?: Record<string, string[]>): ContinentalPick {
  const byCountry = new Map<string, FootClub[]>();
  for (const c of d1Clubs) {
    const list = byCountry.get(c.country) ?? [];
    list.push(c);
    byCountry.set(c.country, list);
  }
  const orderOf = (clubs: FootClub[]): FootClub[] => {
    if (positionsByCountry) {
      const rank = new Map(positionsByCountry[clubs[0]?.country ?? '']?.map((id, i) => [id, i]) ?? []);
      return clubs.slice().sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
    }
    return clubs.slice().sort((a, b) => b.reputation - a.reputation);
  };
  const nations = NATION_LAYOUTS
    .filter(n => byCountry.has(n.iso))
    .map(n => ({ iso: n.iso, strength: n.strength, clubs: orderOf(byCountry.get(n.iso)!) }))
    .sort((a, b) => b.strength - a.strength || b.clubs[0].reputation - a.clubs[0].reputation);

  const picked = new Set<string>();
  const champions: string[] = [];
  const europa: string[] = [];
  const take = (list: string[], n: number, pool: FootClub[]) => {
    for (const club of pool) {
      if (picked.has(club.id)) continue;
      picked.add(club.id);
      list.push(club.id);
      if (list.length >= n) return;
    }
  };
  // Every nation's D1 champion goes to the Champions League…
  for (const nation of nations) take(champions, 1, nation.clubs.slice(0, 1));
  // …then the strongest remaining representatives fill 32.
  const spill = nations.flatMap(n => n.clubs.slice(1, 4)).sort((a, b) => b.reputation - a.reputation);
  take(champions, 32, spill);
  // Europa takes the next representatives until 32.
  take(europa, 32, spill);
  return { champions, europa };
}

/* -------------------------------------------------------------------------
 *  WORLD GENERATION
 *  ---------------------------------------------------------------------- */

/** Same slug twice in a division (e.g. two "Cor…" in ARG D1) must not share an id. */
function uniqueClubId(prefix: string, country: string, short: string, divId: string, used: Set<string>): string {
  const base = stableId(prefix, country, short, divId);
  let id = base;
  let n = 2;
  while (used.has(id)) {
    id = `${base}_${n}`;
    n += 1;
  }
  used.add(id);
  return id;
}

export function generateFootballWorld(rng: Rng, today: string = DEFAULT_SEASON_START): {
  clubs: FootClub[];
  competitions: FootCompetition[];
  freeAgents: FootPlayer[];
  youthPool: FootPlayer[];
} {
  const competitions: FootCompetition[] = [];
  const clubs: FootClub[] = [];
  const freeAgents: FootPlayer[] = [];
  const youthPool: FootPlayer[] = [];
  const divisions = buildDivisionSpecs(rng);
  const usedClubIds = new Set<string>();

  for (const div of divisions) {
    const leagueClubs: FootClub[] = [];
    for (const seed of div.seeds) {
      const size = squadSize(div.tier, div.category);
      const template = POS_BY_SIZE[size] ?? POS_BY_SIZE[10];
      const real = REAL_SQUADS[seed.name];
      const positions = real ? mapRealSquadPositions(real, size) : template;
      const players: FootPlayer[] = positions.map((pos, idx) => {
        const p = generateFootballPlayer({ position: pos, country: div.country, reputation: seed.reputation, tier: div.tier, slot: idx, rng, today });
        // Real names overwrite generated ones AFTER generation: the name
        // draws above are discarded but keep the RNG stream aligned.
        const rs = real?.[idx];
        if (rs) { p.firstName = rs.first; p.lastName = rs.last; }
        return p;
      });
      // Star anchor for bigger clubs
      if (div.tier === 1 && seed.reputation >= 80 && players.length > 11) {
        const star = players[11];
        if (star) {
          star.overall = clamp(star.overall + rng.int(2, 5), 50, 92);
          star.potential = Math.max(star.potential, star.overall);
          star.value = deriveValue(star.overall, star.potential, ageOf(star.birthDate, today), star.contractUntil, Number(today.slice(0, 4)));
        }
      }
      const tactics = defaultTactics();
      const xi = players.slice(0, 11);
      tactics.starting11 = xi.map(p => p.id);
      tactics.bench = players.slice(11, 18).map(p => p.id);
      const byLead = xi.slice().sort((a, b) => {
        const ageA = ageOf(a.birthDate, today);
        const ageB = ageOf(b.birthDate, today);
        return (b.overall + (ageB >= 26 ? 6 : 0)) - (a.overall + (ageA >= 26 ? 6 : 0));
      });
      tactics.captainId = byLead[0]?.id;
      tactics.viceCaptainId = byLead[1]?.id;
      tactics.penaltyTakers = xi.slice(0, 5).map(p => p.id);
      tactics.freeKickTakers = xi.slice(0, 3).map(p => p.id);
      tactics.cornerTakers = xi.slice(0, 2).map(p => p.id);

      const clubId = uniqueClubId('club', div.country, seed.short, div.id, usedClubIds);
      const club: FootClub = {
        id: clubId,
        name: seed.name, shortName: seed.short, city: seed.city, country: div.country,
        league: div.id, tier: div.tier, reputation: seed.reputation,
        budget: seed.budget, wageBudget: Math.round(seed.budget * 0.45),
        squadValue: players.reduce((s, p) => s + p.value, 0),
        stadium: seed.stadium, stadiumCapacity: seed.cap,
        facilities: clamp(5 - div.tier + 1, 1, 5),
        foundedYear: seed.foundedYear,
        color: seed.color,
        players, staff: generateStaff(rng, div.country, staffCount(div.tier, div.category)),
        tactics, objectives: clubObjectives(div.tier, div.category),
        ratings: computeClubRatings(players),
        topPlayers: extractTopPlayers(players),
        boardExpectations: buildBoardExpectations(div.tier, seed.reputation),
        history: [],
      };
      leagueClubs.push(club);
      clubs.push(club);
    }
    competitions.push(buildLeague(div.id, div.name, div.country, div.tier, leagueClubs.map(c => c.id), today));
  }

  // Rivalries: same-city derby first, then the biggest club of the nation.
  const byCity = new Map<string, FootClub[]>();
  for (const c of clubs) {
    if (!c.city) continue;
    const list = byCity.get(c.city) ?? [];
    list.push(c);
    byCity.set(c.city, list);
  }
  const byCountry = new Map<string, FootClub[]>();
  for (const c of clubs) {
    const list = byCountry.get(c.country) ?? [];
    list.push(c);
    byCountry.set(c.country, list);
  }
  for (const c of clubs) {
    const rivals: string[] = [];
    const sameCity = (byCity.get(c.city ?? '') ?? []).filter(x => x.id !== c.id);
    if (sameCity.length) rivals.push(sameCity[0].id);
    const nationTop = (byCountry.get(c.country) ?? [])
      .filter(x => x.id !== c.id && !rivals.includes(x.id))
      .sort((a, b) => b.reputation - a.reputation)[0];
    if (nationTop) rivals.push(nationTop.id);
    c.rivals = rivals.slice(0, 2);
  }

  // Continental cups, seeded once from reputations; re-seeded every season.
  const d1 = clubs.filter(c => c.tier === 1);
  const { champions, europa } = continentalQualifiers(d1);
  competitions.push(buildCup('champions_league', 'Champions League', champions, today));
  competitions.push(buildCup('europa_league', 'Europa League', europa, today));

  // Domestic cups: midweek slots (offset 10 / gap 21) so they miss league Saturdays and CL Tuesdays.
  for (const nation of NATION_LAYOUTS) {
    const ids = pickNationalCupClubs(clubs, nation.iso);
    if (ids.length < 4) continue;
    competitions.push(buildCup(
      nationalCupId(nation.iso),
      nationalCupName(nation.iso),
      ids,
      today,
      { cupType: 'national', country: nation.iso, firstDateOffset: 10, roundGapDays: 21 },
    ));
  }

  // Free agents for emergency signings + a capped academy pool.
  for (let i = 0; i < 60; i++) {
    freeAgents.push(generateFootballPlayer({ position: rng.pick(['GK','CB','CM','RW','ST','LB','RB']), country: rng.pick(FOREIGN_POOL), tier: 2, slot: 14, rng, ageRange: [19, 35], today }));
  }
  for (let i = 0; i < 40; i++) {
    const pos = rng.pick(['GK','CB','CM','RW','ST'] satisfies FootPosition[]);
    youthPool.push(generateFootballPlayer({ position: pos, country: rng.pick(FOREIGN_POOL), tier: 1, slot: 16, ageRange: [16, 18], rng, today }));
  }

  return { clubs, competitions, freeAgents, youthPool };
}

function ageOf(birth: string, today: string): number {
  const by = Number(birth.slice(0, 4));
  return Number(today.slice(0, 4)) - by;
}

function emptyStanding(clubId: string): FootLeagueStanding {
  return { clubId, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, pts: 0, form: [] };
}

function buildLeague(id: string, name: string, country: string, tier: number, clubIds: string[], today: string): FootCompetition {
  return {
    id, name, kind: 'league', country, tier, clubs: clubIds,
    schedule: buildLeagueSchedule(id, clubIds, today),
    standings: clubIds.map(emptyStanding),
    roundsRemaining: clubIds.length - 1,
  };
}

export function buildCup(
  id: string,
  name: string,
  clubIds: string[],
  today: string,
  opts?: { cupType?: 'national' | 'continental'; country?: string; firstDateOffset?: number; roundGapDays?: number },
): FootCompetition {
  const { schedule, roundsRemaining } = buildCupSchedule(id, clubIds, today, {
    firstDateOffset: opts?.firstDateOffset,
    roundGapDays: opts?.roundGapDays,
  });
  return {
    id, name, kind: 'cup',
    cupType: opts?.cupType ?? 'continental',
    country: opts?.country,
    clubs: clubIds,
    schedule, standings: [], roundsRemaining,
  };
}

/** Round-robin single-leg schedule: N-1 matchdays for a league, one every 7 days. */
export function buildLeagueSchedule(compId: string, clubIds: string[], today: string): FootMatchResult[] {
  const ids = clubIds.slice();
  const fixtures: FootMatchResult[] = [];
  if (ids.length % 2 !== 0) ids.push('__bye');
  const n = ids.length;
  const half = n / 2;
  let arr = ids.slice();
  for (let round = 1; round < n; round++) {
    for (let i = 0; i < half; i++) {
      const home = arr[i];
      const away = arr[n - 1 - i];
      if (home === '__bye' || away === '__bye') continue;
      const date = addDays(today, 7 * (round - 1));
      fixtures.push({
        id: uid(`m_${compId}`), competition: compId, round: `Giornata ${round}`, date,
        homeId: home, awayId: away, homeGoals: 0, awayGoals: 0,
        homeXg: 0, awayXg: 0, possesionHome: 0, shotsHome: 0, shotsAway: 0,
        events: [], ratings: {}, played: false,
      });
    }
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }
  return fixtures;
}

export const CURRENT_SEASON_YEAR = Number(DEFAULT_SEASON_START.slice(0,4));

export { hashStr, NATION_LAYOUTS };