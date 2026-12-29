# Bokstavsborgen

Ett svenskt ordspel i 16-bitarsstil där du lägger korsord mot datorn. Spelet körs helt i webbläsaren, på mobil och dator, utan installation.

## Motståndare

| Nivå | Motståndare | Så spelar den |
| --- | --- | --- |
| Lätt | Kvist | Ord på högst 5 bokstäver, låga poäng |
| Medel | Fru Fjäder | Ord på högst 7 bokstäver, måttliga poäng |
| Svår | Bläck | Hela ordlistan, söker bästa draget och sparar bra brickor |

## Regler i korthet

- Brädet är 13×13 rutor och varje spelare har sju brickor.
- B2 och B3 ger bokstaven dubbel eller trippel poäng, O2 och O3 ger hela ordet dubbel eller trippel poäng.
- Fyra dolda skattkistor per parti ger 5 till 25 poäng till den som hittar dem.
- Alla sju brickor i ett drag ger 40 extra poäng.
- Bra drag ger guld som räcker till tips och nya brickutseenden.

## Kör lokalt

Öppna `index.html` i en webbläsare. Inget bygge behövs.

Tester (kräver Node):

```
node test/rules.test.js
node test/complete.test.js 1
node test/levels.test.js svar medel
```

## Filer

- `engine.js`: regler, draggenerator och datorspelare
- `game.js`, `style.css`, `index.html`: gränssnittet
- `dict.js`: ordlistan som ordgraf, byggd med `tools/build_dict.py`

## Ordlista och licens

Orden kommer från [SALDO:s morfologi](https://spraakbanken.gu.se/resurser/saldom) av Språkbanken, licens [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Listan är filtrerad (egennamn, förkortningar och ord över 15 bokstäver är borttagna) och omgjord till en ordgraf. Den är inte SAOL, så enstaka ord kan skilja sig.

Grafiken är gjord med PixelLab.
