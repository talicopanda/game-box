# Voice

How Game Box talks, in three languages: American English, Brazilian Portuguese and Latin American Spanish. Read this before writing or changing any text.

**The voice:** a friendly host explaining a game clearly. Plain, warm and short. The app is not trying to be funny or cool: the fun comes from the games and the people.

There are two registers. Don't mix them:

- **The app's own text** (everything in `app/`: buttons, rules, status, results, room help) is plain and neutral. The rules below are for this.
- **The cards** (`content/*.json`: questions, prompts, scenes, cases) are conversational and can be funny, silly or dry. That's where the humor lives.

## In every language

1. **Say what happens.** A button names its action: "Ask for a hint", not "We're stuck, give us a hint". A status says what people are doing: "Somebody is drawing", not "Art is happening".
2. **No jokes, slang or clipped speech in the app's text.** That includes results: "Nobody changed their vote", not "Nobody budged an inch". Full sentences beat fragments: "When you finish, tap stop", not "Finished? Hit stop."
3. **Write it, don't translate it.** Each language should read as if it was written first.
4. **Short.** One idea per sentence. Buttons are one to four words and start with a verb when they do something.
5. **Friendly, not formal.** Contractions are fine in English. Talk to "you". Never sound like a contract or a manual.
6. **No hype.** No "epic", "insane", "top demais", "brutal". Exclamation marks only when somebody wins or is caught.
7. **Warm, never mean.** Never comment on how well people played beyond a plain result. In cards, tease choices, not people. Nothing sexual or cruel.
8. **Same meaning, same facts.** Numbers, names, clues and rules must match in all three.
9. **Any player can be any gender.** Prefer wording that needs no gender: "Who's the impostor?", "Quem é o impostor?", "Gil venceu", "Ganó Gil".
10. **Don't explain the technology.** No names of services, no protocols. Say what to do: "Put both phones on the same Wi-Fi".
11. Plain punctuation: curly quotes “ ”, no em dashes, `**bold**` only where the game guide allows it. Keep every `{placeholder}`.

## American English

- US spelling and words: color, favorite, check, elevator, movie, vacation, line (not queue), trash, apartment, restroom, soccer, cookie, sweater.
- Contractions always: you're, don't, who's.
- "They" for one person.

## Brazilian Portuguese (pt-BR)

Modern and natural, the way a well-made Brazilian app writes. Not slangy, and not European Portuguese.

| In the app's text, use | Not |
| --- | --- |
| você, vocês | a gente, tu, vosso |
| para, para o, para a | pra, pro (fine in cards) |
| está, estou | tá, tô |
| há | tem (for "there is") |
| é possível, pode, não foi possível | dá pra, não deu |
| os outros, todos, todo mundo | o pessoal, a galera, o resto |
| palpite, dar um palpite, adivinhar | chute, chutar |
| como “…” | tipo “…” |
| em um só celular | num celular só |
| celular, tela, app, time, dupla, rodada, vez, dica | telemóvel, ecrã, aplicação, equipa, volta, turno, pista (for a word clue) |

- Instructions use the você imperative: "Escolha", "Toque", "Passe", "Votem". To the whole table, plural.
- Cards keep spoken Portuguese: "pra", "a gente" and "dá pra" are right at home there.
- Skip English loans when a normal word exists.

## Latin American Spanish (es)

Neutral: understood from Mexico to Argentina, belonging to no single country.

- "Tú" for one person, "ustedes" for the table. Never "vosotros", "vos" or "usted".
- celular, computadora, carro or auto, jugo, papas, refrigerador, manejar, boleto, departamento, enojarse. Not móvil, ordenador, coche, zumo, patatas, conducir, piso, enfadarse, vale, guay.
- Avoid words that are rude or odd somewhere: coger, pito, concha, bicho, chucha, fresa (as snob), torta alone, padre/chévere/chido/bacán as slang.
- Opening marks always: ¿…? ¡…!
- In the app's text, avoid colloquial shortcuts: "se vale", "ojo con", "de una", "qué labia", "nos trabamos". Cards can be looser, without regional slang.
- Titles use a capital only on the first word.

## Words the box always uses

| English | Português | Español |
| --- | --- | --- |
| player / the table | pessoa, quem joga / a mesa | persona, quien juega / la mesa |
| turn | vez | turno |
| round | rodada | ronda |
| clue | dica | pista |
| guess | palpite | respuesta, intento |
| team / pair | time / dupla | equipo / pareja |
| score | placar | marcador |
| point | ponto | punto |
| secret ballot | voto secreto | voto secreto |
| host | quem criou a sala | quien abrió la sala |
| room | sala | sala |
| phone | celular | celular |
| link phones | conectar os celulares | conectar los celulares |
| deck / pile / discards / hand | baralho / monte / descarte / mão | mazo / pila / descarte / mano |
| bluff / fake it | blefar / fingir | hacer un bluf / fingir |
| caught | Descobriram! | ¡Lo descubrieron! |
| Lock it in | Confirmar | Confirmar |
| Got it | Entendi | Entendido |
| Next round | Próxima rodada | Siguiente ronda |
| Play again | Jogar de novo | Jugar otra vez |

## Box descriptions

The `tagline` on the shelf tells people **how the game is played**, so they can choose without opening it. Say what you do and how it's won or what makes it hard. One or two sentences, 60 to 110 characters. Not a slogan.

- Yes: "Everyone gets the same secret word except one person. Give clues, then vote out the faker."
- No: "One of you has no idea."

## Names

Names of games are chosen per language, not translated. Changing one is fine; changing its `id` never is.
