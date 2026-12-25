// titre cherché | année attendue (facultative)
const l = (s) => s.trim().split('\n').map((x) => x.trim()).filter(Boolean).map((x) => { const [q, a] = x.split('|').map((y) => y.trim()); return { q, a: a || null } })
export const film = l(`
Inception|2010
Interstellar|2014
The Dark Knight : Le Chevalier noir|2008
Matrix|1999
Avengers: Endgame|2019
Avengers: Infinity War|2018
Spider-Man: No Way Home|2021
Spider-Man: New Generation|2018
Spider-Man: Across the Spider-Verse|2023
Spider-Man|2002
Iron Man|2008
Les Gardiens de la Galaxie|2014
Deadpool|2016
Logan|2017
Joker|2019
The Batman|2022
Le Seigneur des anneaux : La Communauté de l'anneau|2001
Le Seigneur des anneaux : Le Retour du roi|2003
Harry Potter à l'école des sorciers|2001
Harry Potter et le Prisonnier d'Azkaban|2004
Star Wars, épisode IV : Un nouvel espoir|1977
Star Wars, épisode V : L'Empire contre-attaque|1980
Star Wars, épisode III : La Revanche des Sith|2005
Jurassic Park|1993
Titanic|1997
Avatar|2009
Gladiator|2000
Fight Club|1999
Pulp Fiction|1994
Le Parrain|1972
Forrest Gump|1994
Les Évadés|1994
La Ligne verte|1999
Seven|1995
Shutter Island|2010
Le Loup de Wall Street|2013
Django Unchained|2012
Inglourious Basterds|2009
Whiplash|2014
Parasite|2019
Dune|2021
Dune, deuxième partie|2024
Oppenheimer|2023
Barbie|2023
Mad Max: Fury Road|2015
John Wick|2014
Top Gun: Maverick|2022
Retour vers le futur|1985
E.T., l'extra-terrestre|1982
Alien, le huitième passager|1979
Terminator 2 : Le Jugement dernier|1991
Scarface|1983
Shining|1980
Shrek|2001
Le Roi lion|1994
Toy Story|1995
Le Monde de Nemo|2003
Les Indestructibles|2004
Ratatouille|2007
WALL-E|2008
Là-haut|2009
Vice-versa|2015
Coco|2017
Zootopie|2016
Dragons|2010
Kung Fu Panda|2008
Le Voyage de Chihiro|2001
Mon voisin Totoro|1988
Princesse Mononoké|1997
Le Château ambulant|2004
Your Name|2016
Intouchables|2011
Le Fabuleux Destin d'Amélie Poulain|2001
Astérix et Obélix : Mission Cléopâtre|2002
OSS 117 : Le Caire, nid d'espions|2006
La Haine|1995
Le Dîner de cons|1998
Bienvenue chez les Ch'tis|2008
Taxi|1998
Le Comte de Monte-Cristo|2024
La La Land|2016
Pirates des Caraïbes : La Malédiction du Black Pearl|2003
Hunger Games|2012
Le Labyrinthe|2014
Get Out|2017
Ça|2017
Conjuring : Les Dossiers Warren|2013
Blade Runner 2049|2017
Everything Everywhere All at Once|2022
Very Bad Trip|2009
Will Hunting|1997
The Truman Show|1998
Spider-Man 2|2004
Spider-Man: Homecoming|2017
Spider-Man: Far From Home|2019
Avengers|2012
Captain America: Civil War|2016
Thor: Ragnarok|2017
Black Panther|2018
Doctor Strange|2016
Deadpool et Wolverine|2024
Le Hobbit : Un voyage inattendu|2012
300|2007
Skyfall|2012
Casino Royale|2006
Mission impossible : Fallout|2018
Fast and Furious|2001
Kill Bill : Volume 1|2003
Reservoir Dogs|1992
Les Affranchis|1990
Le Silence des agneaux|1991
Le Prestige|2006
Memento|2000
Tenet|2020
Il faut sauver le soldat Ryan|1998
La Liste de Schindler|1993
Le Pianiste|2002
Léon|1994
Le Cinquième Élément|1997
Les Visiteurs|1993
Le Père Noël est une ordure|1982
La Grande Vadrouille|1966
Les Bronzés|1978
La Cité de la peur|1994
Nos jours heureux|2006
Monstres et Cie|2001
Aladdin|1992
La Reine des neiges|2013
Moi, moche et méchant|2010
Le Grinch|2000
Maman, j'ai raté l'avion !|1990
L'Étrange Noël de monsieur Jack|1993
Sixième Sens|1999
World War Z|2013
Je suis une légende|2007
Scream|1996
Hérédité|2018
A Silent Voice|2016
Super Mario Bros. le film|2023
Minecraft, le film|2025
`)
export const serie = l(`
Breaking Bad|2008
Better Call Saul|2015
Game of Thrones|2011
House of the Dragon|2022
The Walking Dead|2010
The Walking Dead: Daryl Dixon|2023
Stranger Things|2016
Peaky Blinders|2013
The Last of Us|2023
Arcane|2021
The Office|2005
Friends|1994
How I Met Your Mother|2005
The Big Bang Theory|2007
Brooklyn Nine-Nine|2013
Malcolm in the Middle|2000
Black Mirror|2011
Dark|2017
Chernobyl|2019
Squid Game|2021
La Casa de Papel|2017
The Boys|2019
Gen V|2023
Invincible|2021
Vikings|2013
The Witcher|2019
The Mandalorian|2019
Andor|2022
Loki|2021
WandaVision|2021
Marvel's Daredevil|2015
Moon Knight|2022
Prison Break|2005
Lost|2004
Dexter|2006
Sherlock|2010
True Detective|2014
Narcos|2015
Sons of Anarchy|2008
House|2004
Supernatural|2005
Rick and Morty|2013
The Simpsons|1989
South Park|1997
Bref|2011
Kaamelott|2005
Lupin|2021
Le Bureau des Légendes|2015
Wednesday|2022
Euphoria|2019
Sex Education|2019
Severance|2022
Fallout|2024
Silo|2023
Shōgun|2024
The Bear|2022
The Sopranos|1999
The Wire|2002
Band of Brothers|2001
Mr. Robot|2015
One Piece|2023
Avatar: The Last Airbender|2005
Cobra Kai|2018
The Umbrella Academy|2019
Teen Wolf|2011
The Vampire Diaries|2009
Miraculous|2015
Adolescence|2025
Mandalorian|2019
Marvel's The Punisher|2017
Agents of S.H.I.E.L.D.|2013
Fear the Walking Dead|2015
The Walking Dead: The Ones Who Live|2024
Star Wars: The Clone Wars|2008
Gravity Falls|2012
Adventure Time|2010
BoJack Horseman|2014
Family Guy|1999
Love, Death & Robots|2019
The Haunting of Hill House|2018
Mindhunter|2017
Ozark|2017
Suits|2011
Un gars, une fille|1999
Hero Corp|2008
Dix pour cent|2015
Skins|2007
Misfits|2009
`)
export const jeu = l(`
Minecraft|2011
Grand Theft Auto V|2013
Red Dead Redemption 2
Elden Ring|2022
The Witcher 3: Wild Hunt|2015
Cyberpunk 2077|2020
Baldur's Gate 3|2023
Clair Obscur: Expedition 33|2025
The Legend of Zelda: Breath of the Wild|2017
The Legend of Zelda: Tears of the Kingdom|2023
The Legend of Zelda: Ocarina of Time|1998
Super Mario Odyssey|2017
Super Mario Galaxy|2007
Mario Kart 8|2014
Super Smash Bros. Ultimate|2018
Animal Crossing: New Horizons|2020
Pokémon Écarlate et Violet|2022
God of War
God of War Ragnarök
Marvel’s Spider-Man Remastered
Marvel’s Spider-Man: Miles Morales
Marvel's Spider-Man 2
LEGO Marvel Super Heroes
LEGO Star Wars: The Skywalker Saga
LEGO City Undercover
The Last of Us Part I
The Last of Us Part II Remastered
Ghost of Tsushima DIRECTOR'S CUT
Horizon Zero Dawn
Detroit: Become Human
The Walking Dead
Life is Strange
Bloodborne|2015
Astro Bot|2024
Hollow Knight|2017
Hollow Knight: Silksong|2025
Hades
Hades II
Stardew Valley|2016
Terraria|2011
Portal 2|2011
Half-Life 2|2004
Counter-Strike 2
Left 4 Dead 2|2009
DARK SOULS III|2016
DARK SOULS: REMASTERED
Sekiro: Shadows Die Twice|2019
Celeste|2018
Cuphead|2017
Undertale|2015
DELTARUNE
Subnautica|2018
Outer Wilds
It Takes Two|2021
Split Fiction|2025
A Way Out
Hogwarts Legacy|2023
Batman: Arkham City
Batman: Arkham Knight|2015
Assassin's Creed 2
Assassin's Creed IV Black Flag
Assassin's Creed Valhalla
Far Cry 3
BioShock Infinite|2013
DOOM|2016
Resident Evil 4|2023
Resident Evil 2|2019
Resident Evil Village|2021
The Elder Scrolls V: Skyrim Special Edition
Fallout 4|2015
Rocket League|2015
Fortnite|2017
League of Legends|2009
Valorant|2020
Genshin Impact|2020
Overwatch 2
Among Us|2018
Fall Guys
Lethal Company|2023
R.E.P.O.|2025
PEAK|2025
Phasmophobia|2020
Valheim
Sea of Thieves
No Man's Sky|2016
Black Myth: Wukong|2024
Balatro|2024
Vampire Survivors|2022
Slay the Spire|2019
Dead Cells|2018
A Plague Tale: Innocence|2019
Stray|2022
Little Nightmares|2017
INSIDE|2016
LIMBO
The Binding of Isaac: Rebirth|2014
Persona 5 Royal
NieR:Automata|2017
Monster Hunter: World|2018
Metal Gear Solid V: The Phantom Pain|2015
Kingdom Come: Deliverance II|2025
Dying Light|2015
Euro Truck Simulator 2|2012
EA SPORTS FC 25
Forza Horizon 5|2021
Honkai: Star Rail|2023
Zenless Zone Zero|2024
Wuthering Waves|2024
Roblox|2006
Clash Royale|2016
Brawl Stars|2018
Pokémon Épée et Bouclier|2019
Légendes Pokémon : Arceus|2022
Pokémon GO|2016
Super Mario Bros. Wonder|2023
Luigi's Mansion 3|2019
Splatoon 3|2022
Mario Kart World|2025
Donkey Kong Bananza|2025
Metroid Dread|2021
Grand Theft Auto: San Andreas|2004
Uncharted 4: A Thief's End|2016
Ratchet and Clank: Rift Apart|2021
Shadow of the Colossus|2005
Resident Evil 7 Biohazard
SILENT HILL 2|2024
Dead by Daylight|2016
Geometry Dash|2014
Garry's Mod|2006
Human: Fall Flat|2016
Overcooked! 2|2018
Schedule I|2025
HELLDIVERS 2|2024
ARC Raiders|2025
World of Warcraft|2004
Diablo IV
Dofus|2004
Rayman Legends|2013
Rayman Origins
Dishonored|2012
Control Ultimate Edition
Alan Wake 2|2023
Mafia: Definitive Edition|2020
Sifu
Firewatch|2016
The Stanley Parable: Ultra Deluxe|2022
Risk of Rain 2|2020
Factorio|2020
Satisfactory|2024
RimWorld|2018
Hearts of Iron IV|2016
Sid Meier's Civilization VI|2016
Les Sims 4|2014
Tomb Raider|2013
Death Stranding|2019
The Forest|2018
Sons Of The Forest|2024
Palworld
`)
export const manga = l(`
One Piece|1997
Naruto|1999
Bleach|2001
Dragon Ball|1984
Attack on Titan|2009
Demon Slayer|2016
Jujutsu Kaisen|2018
Chainsaw Man|2018
My Hero Academia|2014
Death Note|2003
Fullmetal Alchemist|2001
Hunter x Hunter|1998
Tokyo Ghoul|2011
Berserk|1989
Vagabond|1998
Vinland Saga|2005
One-Punch Man|2012
Blue Lock|2018
Haikyu!!|2012
Kaiju No. 8|2020
Spy x Family|2019
Frieren|2020
Dandadan|2021
Solo Leveling|2018
Slam Dunk|1990
Great Teacher Onizuka|1997
Monster|1994
20th Century Boys|1999
Akira|1982
Gantz|2000
JoJo's Bizarre Adventure|1987
Fairy Tail|2006
Black Clover|2015
The Promised Neverland|2016
Oshi no Ko|2020
Goodnight Punpun|2007
Assassination Classroom|2012
Soul Eater|2004
Fire Force|2015
Tokyo Revengers|2017
Sakamoto Days|2020
Blue Period|2017
Black Butler|2006
Dr. Stone|2017
Nana|2000
Fruits Basket|1998
Horimiya|2011
Parasyte|1989
Hokuto no Ken|1983
City Hunter|1985
Kagurabachi|2023
Look Back|2021
`)
export const anime = l(`
Attack on Titan|2013
Death Note|2006
Fullmetal Alchemist: Brotherhood|2009
One Piece|1999
Naruto|2002
Naruto Shippuden|2007
Demon Slayer: Kimetsu no Yaiba|2019
Jujutsu Kaisen|2020
Hunter x Hunter|2011
My Hero Academia|2016
One-Punch Man|2015
Chainsaw Man|2022
Frieren|2023
Solo Leveling|2024
Dandadan|2024
Vinland Saga|2019
Cyberpunk: Edgerunners|2022
Steins;Gate|2011
Code Geass: Lelouch of the Rebellion|2006
Cowboy Bebop|1998
Neon Genesis Evangelion|1995
Dragon Ball|1986
Dragon Ball Z|1989
Dragon Ball Super|2015
Bleach|2004
Tokyo Ghoul|2014
Haikyu!!|2014
Blue Lock|2022
Spy x Family|2022
Mob Psycho 100|2016
Re:Zero|2016
Sword Art Online|2012
Konosuba|2016
JoJo's Bizarre Adventure|2012
Black Clover|2017
Fairy Tail|2009
Gurren Lagann|2007
Samurai Champloo|2004
Violet Evergarden|2018
Your Lie in April|2014
Assassination Classroom|2015
Dr. Stone|2019
The Promised Neverland|2019
Oshi no Ko|2023
Kaiju No. 8|2024
Parasyte|2014
ERASED|2016
Made in Abyss|2017
Psycho-Pass|2012
The Apothecary Diaries|2023
Great Teacher Onizuka|1999
Hellsing Ultimate|2006
Blue Exorcist|2011
Sakamoto Days|2025
A Silent Voice|2016
Pokémon|1997
Yu-Gi-Oh! Duel Monsters|2000
`)
