# Regelboek Dobbelen

Dit is hoe het spel werkt. De regels staan als losse functies in `src/rules.js`; pas je hier
iets aan, pas het daar ook aan (en andersom).

## Een beurt

1. Je gooit je dobbelstenen (begin van een ronde: 3). Alleen jij kijkt.
2. Je getal is je dobbelstenen van hoog naar laag: 5-3-2 = **532**.
3. Je zegt een getal. Je mag liegen. Het moet hoger zijn dan het getal dat je moest
   verslaan. De eerste van een ronde mag elk geldig getal zeggen.
4. De telefoon gaat naar de volgende speler. Die ziet alleen het getal en kiest:
   - **CHECK**: de echte dobbelstenen worden getoond. Zijn ze **lager** dan het gezegde getal,
     dan verliest de spreker een punt. Anders (**gelijk telt als waar**) verliest de checker.
   - **I BELIEVE**: gooien en hoger zeggen, of **Doorschuiven** / **Blind** (hieronder).
5. De verliezer begint de volgende ronde met weer 3 dobbelstenen.
6. Bij het aantal verliespunten uit de instellingen is het spel afgelopen.

## Zessen

- **Echte zessen vallen weg.** De volgende speler gooit met minder dobbelstenen en moet het
  overgebleven getal verslaan. Zes-zes-vijf, gezegd **665**: nog 1 dobbelsteen, boven **5**.
- **De laatste dobbelsteen blijft altijd.** Zes-zes-zes, gezegd **666**: er vallen er 2 af,
  de volgende gooit met 1 dobbelsteen en probeert weer een 6.
- **Gezegde zessen die je niet echt hebt vallen niet weg.** Gooi je 5-4-3 en zeg je **643**,
  dan blijft de 6 staan en gooit de volgende met 3 dobbelstenen.
- **Het maximum mag je herhalen.** Hoger dan 6, 66 of 666 kan niet, dus je mag het nog een
  keer zeggen, ook als bluf. Zo kan een ketting van zessen doorgaan tot iemand checkt. Niemand
  gaat af door te geloven.
- **PIEUW**: bij een check waarin echt alle dobbelstenen zessen blijken staat het bericht
  erbij. Het spel is daarmee niet meteen afgelopen; het is een gewone check.

## Doorschuiven en Blind

Na **I BELIEVE** kun je in plaats van gooien kiezen. In beide gevallen **kies je zelf het
getal** dat je zegt (hoger dan het vorige; de app stelt één stap omhoog voor, bijvoorbeeld
432 → 433).

- **DOORSCHUIVEN**: er wordt niet gegooid. Bij een check zie je de dobbelstenen die nog in
  het spel zijn van de speler *voor* de doorschuiver (zijn echte zessen eraf). Zijn die lager
  dan het gezegde getal, dan verliest de **doorschuiver**.
- **BLIND**: er wordt voor je gegooid en je ziet het niet. Bij een check wordt dat bekertje
  getoond. Is het lager dan het gezegde getal, dan verliest de **blinde speler**. Echte zessen
  in het bekertje vallen weg, net als altijd.

## Situaties (getest met `npm test`)

| Situatie | Wat gebeurt er |
|---|---|
| 6-6-5, zegt 665 | Volgende gooit met 1 dobbelsteen, moet boven 5 komen |
| Laatste dobbelsteen is een 6, zegt 6 | Volgende gooit weer met 1 dobbelsteen en zegt 6 |
| 6-6-6, zegt 666 | Volgende gooit met 1 dobbelsteen en probeert 6 |
| 5-3-2, zegt 666 (bluf) | Niets valt weg, volgende gooit met 3 dobbelstenen en mag 666 herhalen |
| 5-4-3, zegt 643 | De 6 valt niet weg (niet echt) |
| 4-3-2 gezegd 432, B doorschuift met 551, C checkt | Dobbelstenen 4-3-2 worden getoond, B verliest |
| 4-3-2 gezegd 432, B gaat blind met 551, bekertje 4-2-1, C checkt | 4-2-1 wordt getoond, B verliest |
| B gaat blind met 665, bekertje 6-6-5 | De zessen vallen weg: volgende gooit met 1 dobbelsteen, boven 5 |
| 6-6-5 gezegd 665, B doorschuift met 6, C checkt | Alleen de 5 wordt getoond, B verliest |
