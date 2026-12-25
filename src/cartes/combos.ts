/** Les combos : des cartes faites pour aller ensemble. Réunies dans ton équipe, chacune gagne en force. */
import type { Carte } from './cartes'

/** « nom du combo | carte + carte ». Écrits à la main ; un test vérifie que chaque carte existe. */
const LISTE = `
La batte et son maître|Negan + Lucille, la batte de Negan
Le shérif|Rick Grimes + Le Colt Python de Rick
La samouraï|Michonne Hawthorne + Le katana de Michonne
Le chasseur|Daryl Dixon + L'arbalète de Daryl
L'héritage de papa|Carl Grimes + Le chapeau de shérif
Pour Clementine|Clementine + Lee Everett
Maggie, je te retrouverai|Maggie Greene + Glenn Rhee
Le roi et son tigre|Ezekiel + Le Royaume
Le Guerrier Dragon|Po + Le Parchemin du Dragon
Un petit creux|Po + Les raviolis de Po
Paix intérieure|Maître Shifu + Maître Oogway
L'élève déchu|Tai Lung + Maître Shifu
Le futur roi des pirates|Luffy Monkey + Le chapeau de paille de Luffy
Le fruit défendu|Luffy Monkey + Le Gomu Gomu no Mi
Le chasseur de pirates|Zoro Roronoa + Wado Ichimonji, le sabre de Zoro
Frères de cœur|Luffy Monkey + Ace Portgas
La navigatrice|Nami + Le Log Pose
Plus Ultra|Izuku Midoriya + One For All
Passage de flambeau|Izuku Midoriya + Toshinori Yagi
Demi-chaud, demi-froid|Shouto Todoroki + Katsuki Bakugou
Pika pika|Pikachu + Les Poké Balls
À tous les coups|Mewtwo + La Master Ball
Les trois starters|Bulbizarre + Salamèche + Carapuce
Mère des dragons|Daenerys Targaryen + Drogon
Garde de nuit|Jon Snow + Grand-Griffe
La reine et son trône|Cersei Lannister + Le Trône de fer
Les jumeaux Lannister|Cersei Lannister + Jaime Lannister
Les sœurs Stark|Arya Stark + Sansa Stark
L'hiver vient|Le Roi de la Nuit + Le Mur
L'équipe 7|Naruto Uzumaki + Sasuke Uchiha + Kakashi Hatake
Les yeux rouges|Itachi Uchiha + Le sharingan
Un ramen, un grand|Naruto Uzumaki + Ichiraku Ramen
Le côté obscur|L'armure de Dark Vador + Le sabre laser de Dark Vador
Copilote|Chewbacca + Le Faucon Millenium
Duo de droïdes|R2-D2 + C-3PO
Telle est la voie|Grogu + L'armure mandalorienne
Trio de Shiganshina|Eren Yeager + Mikasa Ackerman + Armin Arlert
Offrez vos cœurs|Levi + Erwin Smith
Le secret de papa|Eren Yeager + La cave de Grisha
Boum|Le Creeper + La TNT
La fin du jeu|L'Ender Dragon + L'œuf de dragon
Premier jour|Steve + La pioche en bois
Les Reliques de la Mort|La Baguette de Sureau + La Cape d'invisibilité
Au secours de Poudlard|L'épée de Gryffondor + Le Choixpeau magique
Le baiser glacé|Un Détraqueur + Azkaban
Le réceptacle|Yuuji Itadori + Sukuna
Les plus forts|Satoru Gojou + Suguru Getou
Première année|Yuuji Itadori + Megumi Fushiguro + Nobara Kugisaki
Père et fils|Megumi Fushiguro + Touji Fushiguro
La fille aux gaufres|Onze + Les gaufres Eggo
Baby-sitter|Dustin Henderson + Steve Harrington
Le maître de l'envers|Vecna + Le Monde à l'envers
Shinigami remplaçant|Ichigo Kurosaki + Rukia Kuchiki
Le contrat|Denji + Pochita
La 4e division|Denji + Power + Aki Hayakawa
Lien du sang|Tanjirou Kamado + Nezuko Kamado
Danse du Dieu du feu|Tanjirou Kamado + Le sabre du Soleil
Enflamme ton cœur|Kyoujurou Rengoku + Le train de l'Infini
Bêtes de scène|Inosuke Hashibira + Zenitsu Agatsuma
La passe parfaite|Shouyou Hinata + Tobio Kageyama
Le cerveau de Nekoma|Kenma Kozume + Tetsurou Kuroo
Pour ceux qui suivront|Gustave + Maelle
Le compte à rebours|La Peintresse + Le Monolithe
Mon précieux|Gollum + L'Anneau unique
Un anneau pour les gouverner|Sauron + L'Anneau unique
Le claquement de doigts|Thanos + Le Gant de l'Infini
Je s'appelle Groot|Groot + Rocket
Digne|Mjöllnir + Asgard
On a du boulot|Walter White + Jesse Pinkman
99,1 % pure|Walter White + La méthamphétamine bleue
Le patron du poulet|Gus Fring + Los Pollos Hermanos
Avocats associés|Saul Goodman + Kim Wexler
Le héros du temps|Link + La Master Sword
La légende|Link + Zelda
Le pouvoir absolu|Ganon + La Triforce
Encore plus grand|Mario + Le super champignon
À dos de Yoshi|Mario + Yoshi
Mère et fille|Ciri + Yennefer
Meilleurs amis|Gon Freecss + Killua Zoldyck
Les frères Elric|Edward Elric + Alphonse Elric
La flamme et le fusil|Roy Mustang + Riza Hawkeye
Fille maligne|Blue + Le vélociraptor
Le gganbu|Seong Gi-hun + Oh Il-nam
Un, deux, trois, soleil|La poupée + Le Maître du jeu
Kinto-un|Gokuu Son + Le nuage magique
Rivaux de toujours|Gokuu Son + Vegeta
La quête des sept boules|Les Dragon Balls + Le Dragon Radar
Les enfants de l'Eva|Shinji Ikari + Rei Ayanami + Asuka Langley Souryuu
Jusqu'au bout|Ellie + Joel
La lame d'Ellie|Ellie + Le couteau d'Ellie
Le contrat du port|Zhongli + Liyue
Éternité|L'Archonte Électro + Inazuma
Kira|Light Yagami + Le Death Note
Échec et mat|Light Yagami + L Lawliet
La pomme de Ryuk|Ryuk + Le Death Note
Le gâteau est un mensonge|Chell + Le générateur de portails
Vieilles ennemies|GLaDOS + Wheatley
Maître et disciple|Saitama + Genos
Farce au bureau|Dwight Schrute + Jim Halpert
On faisait une pause|Ross Geller + Rachel Green
Colocs|Joey Tribbiani + Chandler Bing
Les frères du casse|Le Professeur + Berlin
Tokyo et Rio|Tokyo + Rio
Pas de super|Billy Butcher + Hughie Campbell
Le guerrier noir|Guts + La Tueuse de dragons
Le sacrifice|Griffith + Le béhélit
Vengeance viking|Thorfinn Karlsefni + Askeladd
Mon garçon|Kratos + Atreus
Le fantôme de Sparte|Kratos + Les lames du Chaos
Le froid du Nord|Kratos + La hache Léviathan
S.T.A.R.S.|Jill Valentine + Le Nemesis
Entre deux univers|Miles Morales + Spider-Gwen
Le chevalier noir|La Batmobile + La Batcave
Le signal|Le Bat-Signal + Gotham City
Les jumelles|Rem + Ram
Le voyage du héros|Frieren + Himmel
Maîtresse et élève|Frieren + Fern
Par ordre des Peaky Blinders|Thomas Shelby + Arthur Shelby
Le couple de Kattegat|Ragnar Lothbrok + Lagertha
Le gang de Dutch|Arthur Morgan + John Marston + Dutch van der Linde
L'homme libre|Gordon Freeman + Le pied-de-biche de Gordon
Réveille-toi, samouraï|Johnny Silverhand + Night City
Requiescat in pace|Ezio Auditore + La lame secrète
Un seul ange|Cloud Strife + Séphiroth
Le septième ciel|Cloud Strife + Tifa
Double vitesse|Sonic + Tails
Super Sonic|Sonic + Les Chaos Emeralds
Sœurs ennemies|Jinx + Vi
Vers l'infini|Woody + Buzz l'Éclair
Mmh, donut|Homer Simpson + Un donut
Aventure de vingt minutes|Rick Sanchez + Morty Smith
Un portail vite fait|Rick Sanchez + Le pistolet à portails
Yip yip|Aang + Appa
Chasse à la méduse|Bob l'éponge + Patrick
La famille Forger|Loid Forger + Yor Forger + Anya Forger
Les frères Winchester|Dean Winchester + Sam Winchester
Légen… daire|Barney Stinson + Ted Mosby
Bazinga|Sheldon Cooper + Leonard Hofstadter
Le braquage du siècle|Franklin Clinton + Michael De Santa + Trevor Philips
Finir le combat|Master Chief + Cortana
Partenaires dans le temps|Max Caulfield + Chloe Price
Une photo pour Max|Max Caulfield + L'appareil photo de Max
Mauvais moment|Sans + Papyrus
Mon marais|Shrek + Le marais
On est bientôt arrivés|Shrek + L'Âne
88 miles à l'heure|La DeLorean + L'hoverboard
Le garde du corps|Un Big Daddy + Une Petite Sœur
El Psy Kongroo|Rintarou Okabe + Kurisu Makise
Colocataires opposées|Mercredi Addams + Enid Sinclair
Un coup de main|Mercredi Addams + La Chose
Le 99|Jake Peralta + Raymond Holt
Plus grand à l'intérieur|Le TARDIS + Le tournevis sonique
Capitaine Jack|Le Black Pearl + Le compas de Jack
Vagabonds de l'espace|Spike Spiegel + Faye Valentine
`
export interface Combo { cle: string; nom: string; cartes: Carte[] }
export const nomsDesCombos = LISTE.trim().split('\n').map((l) => { const [nom, c] = l.split('|'); return { nom, cartes: c.split(' + ') } })

let fait: { de: Carte[]; l: Combo[] } | null = null
export function combosDe(cartes: Carte[]): Combo[] {
  if (fait?.de === cartes) return fait.l
  const parNom = new Map(cartes.filter((c) => c.genre === 'perso' || c.genre === 'objet' || c.genre === 'lieu').map((c) => [c.nom, c]))
  const l = nomsDesCombos.flatMap(({ nom, cartes: c }) => { const t = c.map((n) => parNom.get(n)); return t.every((x) => x !== undefined) ? [{ cle: nom, nom, cartes: t }] : [] })
  fait = { de: cartes, l }
  return l
}
