# Componenti — anatomia chiusa per siti (button, dropdown, selectbox, frame)

Fonte idee (nessun codice copiato): Base UI (Select/Menu/Combobox, MIT), shadcn/ui composition, Atlassian motion tokens, NN/G duration/easing. Ogni tabella si applica solo se il componente è nel brief (gradino 0 default).

## Tasti (button)

Varianti: primary / secondary / ghost / danger. Size da `sizing.md`. Slot: icona + label, mai icona sola senza `aria-label`.

Stati obbligatori: hover / press / focus-visible / disabled / loading.
- press: `scale(0.97)`, 80–150ms `ease-out`; press ~100ms, release 150–200ms. Range scala mai sotto 0.95 (glitch) né sopra 0.98 (invisibile).
- hover: solo dietro `@media (hover:hover) and (pointer:fine)`; su touch niente stati appiccicati.
- loading: handoff idle → loading (spinner) → success (check + label, verde 2s poi idle) / error; contenuto che scorre in verticale, non sostituzione secca.
- focus-visible: anello sempre visibile, contrasto ≥3:1; mai `outline:none` senza sostituto.
- reduced-motion: niente scale/spostamenti; feedback via colore/opacità/testo istantanei.

## Dropdown (menu azioni) ≠ Selectbox (valore form) ≠ Combobox (filtro)

**Dropdown**: Trigger(button) + Portal + Positioner + Popup + Item + Separator + Group + GroupLabel. Esc chiude e riporta focus al trigger. Frecce/Home/End/typeahead. `openOnHover` solo con delay; mai info essenziali solo-hover (tastiera e touch restano fuori).

**Selectbox**: Root + Label + Trigger + Value(placeholder) + Icon + Portal + Backdrop + Positioner + Popup + List + Item + ItemText + ItemIndicator + Group/GroupLabel + Separator + ScrollArrow. `alignItemWithTrigger` solo se non copre la label. Liste lunghe → Combobox, non Select.

**Chiusura animata**: il popup resta montato finché l'exit finisce (enter 150ms / exit 100ms). Con CSS puro usare `data-starting-style` / `data-ending-style` per non smontare prima della fine.

## Frame (dialog / modal / drawer / card / sezione)

Backdrop con fade 200ms. Popup enter 250ms `ease-out` / exit 200ms `ease-in` (entra più lento di quanto esce, così l'occhio prevede dove si ferma). Esc + click-fuori + focus trap + `::backdrop`. Una sezione per schermata a desktop (1440). Drawer mobile = stessa shell sidebar dentro `Sheet`.

## Matrice motion per componente

| caso | durata | easing | uso |
|---|---|---|---|
| focus instant | 0ms | — | feedback immediato |
| hover alta-frequenza | 50ms | practical-out `cubic-bezier(0.4,1,0.6,1)` | righe lista |
| press / exit popup | 100ms | ease-out / ease-in | tattile |
| hover-press enfasi / enter popup | 150ms | ease-out | micro-interazione tipica |
| exit modal/flag | 200ms | ease-in | esce rapido |
| enter modal/flag | 250ms | ease-out | entra morbido |
| transizione pagina | 400ms | in-out | solo se porta significato |
| overlay full / onboarding | 600ms | in-out | max |

Regole: ogni micro-interazione nomina trigger/regola/feedback/after-state o è decorazione; anima `transform`+`opacity`; mai `linear` per movimento spaziale; autoplay ≥5s con play/pausa; reduced-motion: `transition-duration:1ms`, feedback conservato via colore/testo/stato.
