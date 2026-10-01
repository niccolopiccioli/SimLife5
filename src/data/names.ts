/**
 * Realistic-ish name pools for procedural entity generation, grouped by region.
 * Used by demo DB generator and youth talent system.
 */
import type { Rng } from '@/lib/util/rng';
import { SOCCERWIKI_FIRST, SOCCERWIKI_LAST } from './demo/soccerwiki';

export interface NamePool {
  first: string[];
  last: string[];
}

export const NAME_POOLS: Record<string, NamePool> = {
  IT: {
    first: ['Marco', 'Luca', 'Matteo', 'Davide', 'Lorenzo', 'Francesco', 'Andrea', 'Simone', 'Riccardo', 'Alessandro', 'Federico', 'Gianluca', 'Stefano', 'Nicola', 'Paolo', 'Antonio', 'Giuseppe', 'Salvatore', 'Vincenzo', 'Mirko', 'Gabriele', 'Tommaso', 'Diego', 'Samuele', 'Matteo', 'Giovanni', 'Christian', 'Manuel'],
    last: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Costa', 'Mancini', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Mariani', 'Rinaldi', 'Caruso', 'Ferrara', 'Galli', 'Martini', 'Villa', 'Conte', 'Marchetti', 'Ferri', 'Bellini', 'Basile', 'Grasso'],
  },
  ES: {
    first: ['Sergio', 'Carlos', 'Javier', 'Pablo', 'Diego', 'Álvaro', 'Marc', 'Iker', 'Mario', 'Nacho', 'Pedro', 'Hugo', 'Raúl', 'Adrián', 'Borja', 'Gonzalo', 'Marco', 'Unai', 'Ander', 'Mikel'],
    last: ['García', 'Rodríguez', 'Martínez', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Fernández', 'González', 'Díaz', 'Ruiz', 'Moreno', 'Jiménez', 'Álvarez', 'Romero', 'Vázquez', 'Herrera', 'Molina', 'Torres', 'Ramírez'],
  },
  GB: {
    first: ['Jack', 'Harry', 'Oliver', 'George', 'Jacob', 'Charlie', 'Thomas', 'James', 'William', 'Daniel', 'Liam', 'Noah', 'Ethan', 'Mason', 'Aston', 'Cole', 'Reece', 'Trent', 'Marcus', 'Declan'],
    last: ['Smith', 'Jones', 'Taylor', 'Brown', 'Williams', 'Wilson', 'Johnson', 'Davies', 'Robinson', 'Wright', 'Thompson', 'Walker', 'White', 'Hall', 'Green', 'Wood', 'Harris', 'Clarke', 'Lewis', 'Walker'],
  },
  FR: {
    first: ['Antoine', 'Hugo', 'Léo', 'Raphaël', 'Arthur', 'Louis', 'Nathan', 'Théo', 'Adam', 'Jules', 'Gabriel', 'Lucas', 'Mattéo', 'Enzo', 'Noah', 'Aaron', 'Ethan', 'Naïm', 'Wesley', 'Karim'],
    last: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garcia', 'David', 'Bertrand', 'Roux', 'Vincent', 'Fournier', 'Morel'],
  },
  DE: {
    first: ['Lukas', 'Felix', 'Jonas', 'Maximilian', 'Paul', 'Niklas', 'Tobias', 'Finn', 'Philipp', 'David', 'Florian', 'Tim', 'Julian', 'Moritz', 'Marcel', 'Leon', 'Elias', 'Noah', 'Liam', 'Bastian'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Schwarz', 'Zimmermann'],
  },
  AR: {
    first: ['Santiago', 'Mateo', 'Benjamín', 'Tomás', 'Juan', 'Joaquín', 'Bautista', 'Lautaro', 'Benicio', 'Thiago', 'Ignacio', 'Agustín', 'Pedro', 'Valentín', 'Franco', 'Nicolás', 'Tobías', 'Emir', 'Lisandro', 'Ezequiel'],
    last: ['González', 'Rodríguez', 'García', 'Fernández', 'López', 'Martínez', 'Pérez', 'Sánchez', 'Romero', 'Sosa', 'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Suárez', 'Aguirre'],
  },
  BR: {
    first: ['Pedro', 'João', 'Lucas', 'Matheus', 'Gabriel', 'Miguel', 'Arthur', 'Davi', 'Bernardo', 'Heitor', 'Rafael', 'Felipe', 'Bruno', 'Vinícius', 'Caio', 'Enzo', 'Murilo', 'Yuri', 'Wesley', 'André'],
    last: ['Silva', 'Santos', 'Souza', 'Oliveira', 'Pereira', 'Ferreira', 'Lima', 'Almeida', 'Costa', 'Rodrigues', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Ribeiro', 'Alves', 'Barbosa', 'Cardoso', 'Mendes', 'Nunes'],
  },
  NL: {
    first: ['Daan', 'Sem', 'Lucas', 'Lars', 'Levi', 'Finn', 'Bram', 'Thijs', 'Sven', 'Jesse', 'Ruben', 'Niels', 'Joost', 'Floris', 'Stijn', 'Max', 'Mike', 'Tim', 'Wouter', 'Bram'],
    last: ['de Jong', 'Jansen', 'de Vries', 'van den Berg', 'van Dijk', 'Bakker', 'Janssen', 'Visser', 'Smit', 'Meyer', 'de Boer', 'Mulder', 'de Groot', 'Bos', 'Vos', 'Peters', 'Hendriks', 'van Dam', 'Dijkstra', 'Smits'],
  },
  PT: {
    first: ['João', 'Tiago', 'Rúben', 'Diogo', 'Bruno', 'André', 'Pedro', 'Miguel', 'Rafael', 'Nuno', 'Hugo', 'Ricardo', 'Daniel', 'Gonçalo', 'Fábio', 'Vasco', 'Paulo', 'Mário', 'Adriano', 'Carlos'],
    last: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Rodrigues', 'Costa', 'Martins', 'Sousa', 'Fernandes', 'Gomes', 'Lopes', 'Marques', 'Almeida', 'Ribeiro', 'Pinto', 'Carvalho', 'Teixeira', 'Moreira', 'Correia'],
  },
  US: {
    first: ['Tyler', 'Hunter', 'Carter', 'Mason', 'Ethan', 'Noah', 'Liam', 'Logan', 'Aiden', 'Cooper', 'Brayden', 'Carson', 'Blake', 'Chase', 'Dakota', 'Ryder', 'Wyatt', 'Hunter', 'Easton', 'Jaxon'],
    last: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin'],
  },
  TR: {
    first: ['Emre', 'Burak', 'Hakan', 'Arda', 'Cenk', 'Mert', 'Ozan', 'Furkan', 'Yusuf', 'Barış', 'Kerem', 'Umut', 'Taylan', 'Doğukan', 'Salih', 'Berat', 'Eren', 'Can', 'Volkan', 'Serdar'],
    last: ['Yılmaz', 'Kaya', 'Demir', 'Çelik', 'Şahin', 'Yıldız', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Koç', 'Kurt', 'Öztürk', 'Aydın', 'Şimşek', 'Polat', 'Erdoğan', 'Güneş', 'Aksoy'],
  },
  JP: {
    first: ['Haruto', 'Yuto', 'Sota', 'Kaito', 'Riku', 'Daiki', 'Ren', 'Shota', 'Takumi', 'Kenta', 'Ryoma', 'Hiroki', 'Kazuki', 'Tsubasa', 'Yamato', 'Sora', 'Ryo', 'Koki', 'Shinji', 'Takashi'],
    last: ['Tanaka', 'Sato', 'Suzuki', 'Takahashi', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Yoshida', 'Yamada', 'Sasaki', 'Yamaguchi', 'Matsumoto', 'Inoue', 'Kimura', 'Hayashi', 'Shimizu', 'Abe'],
  },
  KR: {
    first: ['Minjun', 'Jiho', 'Sejun', 'Hyunwoo', 'Jiwon', 'Taehyun', 'Junho', 'Woojin', 'Jinwoo', 'Doyun', 'Sangmin', 'Byeongho', 'Geon', 'Yohan', 'Minsoo', 'Sungmin', 'Donghyun', 'Kangin', 'Jaehyun', 'Seungwoo'],
    last: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim', 'Han', 'Oh', 'Seo', 'Shin', 'Kwon', 'Hwang', 'Ahn', 'Song', 'Yoo', 'Hong'],
  },
  MX: {
    first: ['Santiago', 'Mateo', 'Sebastián', 'Leonardo', 'Diego', 'Emiliano', 'Ángel', 'Rodrigo', 'Javier', 'Carlos', 'Luis', 'Miguel', 'Jorge', 'Raúl', 'César', 'Óscar', 'Héctor', 'Fernando', 'Andrés', 'Arturo'],
    last: ['Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Rodríguez', 'Sánchez', 'Ramírez', 'Flores', 'Gómez', 'Torres', 'Díaz', 'Vázquez', 'Reyes', 'Morales', 'Jiménez', 'Castro', 'Gutiérrez', 'Ortiz'],
  },
  CH: {
    first: ['Nico', 'Luca', 'Noah', 'Sven', 'Fabian', 'Jonas', 'Andrin', 'Leandro', 'Jan', 'Ramon', 'Nando', 'Loris', 'Stefano', 'Remo', 'Michel', 'Casimir', 'Pascal', 'Cedric', 'Kevin', 'Silvan'],
    last: ['Müller', 'Meier', 'Schmid', 'Keller', 'Weber', 'Huber', 'Meyer', 'Schneider', 'Frei', 'Baumann', 'Fischer', 'Zürcher', 'Brunner', 'Widmer', 'Steiner', 'Moser', 'Häberli', 'Marti', 'Bürki', 'Aebischer'],
  },
  AT: {
    first: ['David', 'Lukas', 'Julian', 'Christoph', 'Stefan', 'Florian', 'Markus', 'Andreas', 'Manuel', 'Michael', 'Martin', 'Alexander', 'Thomas', 'Patrick', 'Kevin', 'Daniel', 'Maximilian', 'Vincent', 'Nico', 'Fabian'],
    last: ['Gruber', 'Huber', 'Bauer', 'Wagner', 'Müller', 'Pichler', 'Steiner', 'Moser', 'Mayer', 'Hofer', 'Leitner', 'Berger', 'Fuchs', 'Eder', 'Fischer', 'Weber', 'Auer', 'Mayr', 'Reiter', 'Fellner'],
  },
  GR: {
    first: ['Giorgos', 'Kostas', 'Dimitris', 'Nikos', 'Panagiotis', 'Vasilis', 'Christos', 'Yannis', 'Stelios', 'Tasos', 'Manolis', 'Sotiris', 'Alexandros', 'Pavlos', 'Theodoros', 'Antonis', 'Fotis', 'Michalis', 'Angelos', 'Petros'],
    last: ['Papadopoulos', 'Georgiou', 'Nikolaou', 'Dimitriou', 'Papageorgiou', 'Vasileiou', 'Konstantinou', 'Antoniou', 'Panagiotou', 'Katsaros', 'Kyriakou', 'Ioannou', 'Christodoulou', 'Lampropoulos', 'Anastasiou', 'Vlachos', 'Mavros', 'Kalogeropoulos', 'Lazarou', 'Stavropoulos'],
  },
  RU: {
    first: ['Dmitri', 'Alexei', 'Sergei', 'Ivan', 'Maxim', 'Andrei', 'Nikita', 'Pavel', 'Roman', 'Kirill', 'Denis', 'Artem', 'Vladimir', 'Yuri', 'Anton', 'Egor', 'Fedor', 'Boris', 'Gleb', 'Timofei'],
    last: ['Ivanov', 'Petrov', 'Sidorov', 'Kuznetsov', 'Smirnov', 'Volkov', 'Sokolov', 'Popov', 'Lebedev', 'Kozlov', 'Novikov', 'Morozov', 'Fyodorov', 'Mikhailov', 'Belov', 'Zaitsev', 'Pavlov', 'Semyonov', 'Golubev', 'Vinogradov'],
  },
  UA: {
    first: ['Oleksandr', 'Andriy', 'Oleh', 'Viktor', 'Serhiy', 'Mykola', 'Volodymyr', 'Yevhen', 'Ruslan', 'Danylo', 'Artem', 'Bohdan', 'Taras', 'Yaroslav', 'Ivan', 'Maksym', 'Vitaliy', 'Denys', 'Svyatoslav', 'Borys'],
    last: ['Shevchenko', 'Kovalenko', 'Boyko', 'Bondarenko', 'Tkachenko', 'Kravchenko', 'Kovalchuk', 'Shevchuk', 'Polishchuk', 'Lysenko', 'Melnyk', 'Hrytsenko', 'Didenko', 'Marchenko', 'Kostyuk', 'Mazur', 'Sydorenko', 'Yakovenko', 'Kozachenko', 'Levchenko'],
  },
  CZ: {
    first: ['Jan', 'Petr', 'Tomáš', 'Martin', 'Jakub', 'Lukáš', 'Marek', 'Ondřej', 'Filip', 'Václav', 'Pavel', 'Michal', 'Adam', 'David', 'Josef', 'Pavel', 'Karel', 'Milan', 'Radek', 'Patrik'],
    last: ['Novák', 'Svoboda', 'Novotný', 'Dvořák', 'Černý', 'Procházka', 'Kučera', 'Veselý', 'Horák', 'Němec', 'Marek', 'Pospíšil', 'Jelínek', 'Král', 'Růžička', 'Beneš', 'Fiala', 'Sedláček', 'Doležal', 'Zeman'],
  },
  PL: {
    first: ['Jakub', 'Kacper', 'Mateusz', 'Szymon', 'Bartosz', 'Michał', 'Piotr', 'Kamil', 'Filip', 'Tomasz', 'Adam', 'Dawid', 'Marcin', 'Wojciech', 'Łukasz', 'Paweł', 'Sebastian', 'Rafał', 'Marek', 'Karol'],
    last: ['Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kowalczyk', 'Kamiński', 'Lewandowski', 'Zieliński', 'Szymański', 'Woźniak', 'Dąbrowski', 'Kozłowski', 'Jankowski', 'Mazur', 'Krawczyk', 'Piotrowski', 'Grabowski', 'Pawłowski', 'Michalski', 'Nowicki'],
  },
  DK: {
    first: ['Mikkel', 'Lucas', 'Christian', 'Anders', 'Rasmus', 'Jonas', 'Simon', 'Nikolai', 'Emil', 'Frederik', 'Magnus', 'Mathias', 'Oliver', 'Sebastian', 'Victor', 'William', 'Alexander', 'Daniel', 'Tobias', 'Jacob'],
    last: ['Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersen', 'Christensen', 'Larsen', 'Sørensen', 'Rasmussen', 'Jørgensen', 'Petersen', 'Madsen', 'Kristensen', 'Olsen', 'Thomsen', 'Christiansen', 'Poulsen', 'Johansen', 'Møller', 'Mikkelsen'],
  },
  SE: {
    first: ['Erik', 'Lars', 'Karl', 'Anders', 'Johan', 'Per', 'Nils', 'Lennart', 'Mikael', 'Oskar', 'Gustav', 'Viktor', 'Emil', 'Axel', 'Hugo', 'Oliver', 'William', 'Elias', 'Noah', 'Olle'],
    last: ['Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Eriksson', 'Larsson', 'Olsson', 'Persson', 'Svensson', 'Gustafsson', 'Pettersson', 'Jansson', 'Hansson', 'Bengtsson', 'Jönsson', 'Lindberg', 'Jakobsson', 'Magnusson', 'Olofsson', 'Lindström'],
  },
  NO: {
    first: ['Olav', 'Magnus', 'Lars', 'Henrik', 'Espen', 'Anders', 'Sander', 'Jonas', 'Kristian', 'Markus', 'Marius', 'Emil', 'Sondre', 'Eirik', 'Mikkel', 'Fredrik', 'Oskar', 'Vetle', 'Håkon', 'Johannes'],
    last: ['Hansen', 'Johansen', 'Olsen', 'Larsen', 'Andersen', 'Pedersen', 'Nilsen', 'Kristiansen', 'Jensen', 'Karlsen', 'Johnsen', 'Pettersen', 'Eriksen', 'Berg', 'Haugen', 'Hagen', 'Johannessen', 'Andreassen', 'Jacobsen', 'Halvorsen'],
  },
  SAU: {
    first: ['Mohammed', 'Ahmed', 'Abdullah', 'Fahad', 'Khalid', 'Omar', 'Saud', 'Yasser', 'Nasser', 'Salem', 'Turki', 'Nawaf', 'Faisal', 'Saleh', 'Hassan', 'Ibrahim', 'Mansour', 'Hattan', 'Sultan', 'Abdulaziz'],
    last: ['Al-Dossari', 'Al-Qahtani', 'Al-Otaibi', 'Al-Harbi', 'Al-Ghamdi', 'Al-Zahrani', 'Al-Shehri', 'Al-Mutairi', 'Al-Anzi', 'Al-Balawi', 'Al-Shammari', 'Al-Subaie', 'Al-Hazmi', 'Al-Ahmed', 'Al-Osaimi', 'Al-Bahrani', 'Al-Tamimi', 'Al-Juhani', 'Al-Khathlan', 'Al-Bassam'],
  },
  WORLD: {
    first: ['Alex', 'Niko', 'Leo', 'Max', 'Theo', 'Kenji', 'Yuki', 'Soren', 'Mateo', 'Lars', 'Basti', 'Sami', 'Kai', 'Ravi', 'Omar', 'Adam', 'Eric', 'David', 'Tom', 'Noah'],
    last: ['Tanaka', 'Yamamoto', 'Sørensen', 'Lindström', 'Murakami', 'Kovacs', 'Novak', 'Petrov', 'Ivanov', 'Kim', 'Park', 'Singh', 'Khan', 'Nakamura', 'Olsen', 'Berg', 'Hofmann', 'Lee', 'Chen', 'Wang'],
  },
};

export const NATIONALITIES = [
  { iso: 'IT', region: 'IT' }, { iso: 'ES', region: 'ES' }, { iso: 'FR', region: 'FR' },
] as const;

/** Share of names drawn from the real-world SoccerWiki pools (rest: regional flavor). */
const REAL_NAME_RATE = 0.5;

/* Each helper consumes exactly ONE rng draw — same as the rng.pick it
 * replaces — so swapping in real names never shifts simulation streams. */
export function pickFirstName(rng: Rng, pool: NamePool): string {
  const r = rng.next();
  if (r < REAL_NAME_RATE && SOCCERWIKI_FIRST.length > 0) {
    return SOCCERWIKI_FIRST[Math.floor((r / REAL_NAME_RATE) * SOCCERWIKI_FIRST.length)];
  }
  return pool.first[Math.floor(r * pool.first.length)];
}

export function pickLastName(rng: Rng, pool: NamePool): string {
  const r = rng.next();
  if (r < REAL_NAME_RATE && SOCCERWIKI_LAST.length > 0) {
    return SOCCERWIKI_LAST[Math.floor((r / REAL_NAME_RATE) * SOCCERWIKI_LAST.length)];
  }
  return pool.last[Math.floor(r * pool.last.length)];
}