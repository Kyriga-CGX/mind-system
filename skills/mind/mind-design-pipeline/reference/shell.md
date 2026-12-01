# Shell — sidebar / header / footer per siti e dashboard

Fonte idee (nessun codice copiato): shadcn/ui Sidebar composition, dashboard shell blocks. La shell è il frame persistente: navigazione + header + area contenuto + regole responsive che li legano.

## Sidebar

Composizione: Provider(stato `expanded`/`collapsed`, `openMobile`) + Sidebar(variant `floating`/`inset`) + Header(sticky top: brand, workspace switcher) + Content(scrollabile: Group/GroupLabel/GroupAction/Menu/Item/Button/Badge/Action/Sub) + Footer(sticky bottom: utente, settings, upgrade) + Rail(resize) + Inset(main) + Trigger(toggle).

Regole:
- `SidebarProvider` avvolge tutto il layout, non solo la sidebar (stato e mobile detection da context).
- Desktop: sidebar persistente; mobile: stessa sidebar dentro drawer/`Sheet`.
- Active state sempre visibile su parent + child; gruppi con label maiuscole, submenu collapsabili.
- Footer con card promozionale/user menu sempre raggiungibili a entrambe le larghezze.

## Header

Sticky top, lean: ogni pixel tolto al contenuto va giustificato. Contiene: breadcrumb, command/search, notifiche, avatar/menu utente, theme toggle. Su mobile il toggle sidebar vive qui.

## Footer (piè di pagina)

Nel content: fondo pagina con crediti foto in riga espandibile, mai caption per riempire. Nella sidebar: `SidebarFooter` sticky bottom (utente/settings). Contrasto e focus come tutto il resto; niente testo inventato (indirizzi, civici).

## Layout

`flex min-h-screen`; content `flex-1 p-6` con scroll proprio; shell come Server Component, hydrate solo sugli interattivi (chart, tabelle, toggle). Dark mode via variabili, non via override.

## Check shell (per visual-gate)

1. Header sticky e magro; breadcrumb leggibile a 390px.
2. Sidebar: active parent+child visibili; collapse/expand senza sovrapposizioni; drawer mobile funzionante.
3. Footer con crediti reali o dichiarazione stand-in; nessun placeholder.
