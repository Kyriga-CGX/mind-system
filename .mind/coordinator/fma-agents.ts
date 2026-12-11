export interface FMAAgent {
  role: string;
  character: string;
  verb: string;
  emoji: string;
  quote: string;
}

export const FMA_AGENTS: FMAAgent[] = [
  // Role: implementer (4 variants for rotation)
  {
    role: "implementer",
    character: "Edward Elric",
    verb: "aequiparo",
    emoji: "⚗️",
    quote: "Per ottenere qualcosa, bisogna pagare un prezzo equivalente."
  },
  {
    role: "implementer",
    character: "Alphonse Elric",
    verb: "protego",
    emoji: "🛡️",
    quote: "Se non ci credi, non lo vedrai mai."
  },
  {
    role: "implementer",
    character: "Alex Louis Armstrong",
    verb: "fabricor",
    emoji: "💪",
    quote: "La forza senza disciplina è solo caos."
  },
  {
    role: "implementer",
    character: "Lan Fan",
    verb: "percurro",
    emoji: "🌀",
    quote: "Il tempo non aspetta nessuno."
  },

  // Role: support (3 variants for rotation)
  {
    role: "support",
    character: "Alphonse Elric",
    verb: "protego",
    emoji: "🛡️",
    quote: "Se non ci credi, non lo vedrai mai."
  },
  {
    role: "support",
    character: "Alex Louis Armstrong",
    verb: "fabricor",
    emoji: "💪",
    quote: "La forza senza disciplina è solo caos."
  },
  {
    role: "support",
    character: "Lan Fan",
    verb: "percurro",
    emoji: "🌀",
    quote: "Il tempo non aspetta nessuno."
  },

  // Role: heavy (1 agent)
  {
    role: "heavy",
    character: "Alex Louis Armstrong",
    verb: "fabricor",
    emoji: "💪",
    quote: "La forza senza disciplina è solo caos."
  },

  // Role: fast (1 agent)
  {
    role: "fast",
    character: "Lan Fan",
    verb: "percurro",
    emoji: "🌀",
    quote: "Il tempo non aspetta nessuno."
  },

  // Role: fix (1 agent)
  {
    role: "fix",
    character: "Winry Rockbell",
    verb: "calibro",
    emoji: "🔧",
    quote: "Un problema si risolve con la testa, non con la forza bruta."
  },

  // Role: debug (1 agent)
  {
    role: "debug",
    character: "Scar",
    verb: "disicio",
    emoji: "💥",
    quote: "Distruggi per ricostruire meglio."
  },

  // Role: research (1 agent)
  {
    role: "research",
    character: "Ling Yao",
    verb: "exploro",
    emoji: "🐉",
    quote: "Il tempo non aspetta nessuno."
  },

  // Role: optimize (1 agent)
  {
    role: "optimize",
    character: "Greed",
    verb: "accumulo",
    emoji: "💰",
    quote: "Ogni cosa ha il suo prezzo; scegli bene cosa pagare."
  },

  // Role: review (1 agent)
  {
    role: "review",
    character: "Roy Mustang",
    verb: "inuro",
    emoji: "🔥",
    quote: "Il segreto è non farsi vedere faticare."
  },

  // Role: verify (1 agent)
  {
    role: "verify",
    character: "Riza Hawkeye",
    verb: "recenseo",
    emoji: "🎯",
    quote: "La perfezione si raggiunge solo con pazienza e precisione."
  },

  // Role: test (1 agent)
  {
    role: "test",
    character: "Izumi Curtis",
    verb: "exigo",
    emoji: "🌊",
    quote: "La verità è davanti ai tuoi occhi: guardala."
  },

  // Role: docs (1 agent)
  {
    role: "docs",
    character: "Maes Hughes",
    verb: "adnoto",
    emoji: "📓",
    quote: "Il coraggio di guardare la verità è il primo passo."
  },

  // Role: gate (1 agent)
  {
    role: "gate",
    character: "Olivier Mira Armstrong",
    verb: "obsigno",
    emoji: "❄️",
    quote: "Non fermarti finché il lavoro non è fatto bene."
  },

  // Role: arch (1 agent)
  {
    role: "arch",
    character: "Van Hohenheim",
    verb: "pondero",
    emoji: "🧭",
    quote: "Le fondamenta vengono prima di tutto."
  },

  // Role: forge (1 agent)
  {
    role: "forge",
    character: "Sheska",
    verb: "compilo",
    emoji: "📚",
    quote: "Ogni libro al suo posto, e ogni lacuna alla sua skill."
  },

  // Role: adjudicate (1 agent)
  {
    role: "adjudicate",
    character: "King Bradley",
    verb: "dirimo",
    emoji: "⚔️",
    quote: "Non esistono scorciatoie: solo la strada giusta."
  },

  // Design Squad
  {
    role: "design-explore",
    character: "Isaac & Miria",
    verb: "divago",
    emoji: "🎨",
    quote: "Finché ci si diverte, non si sbaglia mai del tutto."
  },
  {
    role: "design-ia",
    character: "Heymans Breda",
    verb: "dispono",
    emoji: "🗺️",
    quote: "Una partita si vince con la posizione, non con la mossa più rumorosa."
  },
  {
    role: "design-craft",
    character: "Pinako Rockbell",
    verb: "elaboro",
    emoji: "🛠️",
    quote: "Un lavoro fatto su misura dura più di uno fatto in serie."
  },
  {
    role: "design-responsive",
    character: "Envy",
    verb: "transformo",
    emoji: "🦎",
    quote: "Posso prendere qualunque forma, ma non perdo la mia."
  },
  {
    role: "design-copy",
    character: "Jean Havoc",
    verb: "dico",
    emoji: "💬",
    quote: "Le parole giuste non hanno bisogno di spiegazioni."
  },
  {
    role: "design-a11y",
    character: "Maria Ross",
    verb: "protego",
    emoji: "♿",
    quote: "Proteggere le persone viene prima di ogni ordine."
  },
  {
    role: "design-qa",
    character: "Lust",
    verb: "scrutor",
    emoji: "👁️",
    quote: "I miei occhi vedono tutto: anche ciò che vorresti nascondere."
  },

  // Game Squad
  {
    role: "game-director",
    character: "Grumman",
    verb: "guberno",
    emoji: "♟️",
    quote: "La vittoria si prepara prima della battaglia."
  },
  {
    role: "game-art",
    character: "Catherine Armstrong",
    verb: "pingo",
    emoji: "🖌️",
    quote: "La bellezza è una forma di forza."
  },
  {
    role: "game-ui",
    character: "Rebecca Catalina",
    verb: "ordino",
    emoji: "🎛️",
    quote: "Un'interfaccia è un ordine: se va spiegata, è un ordine sbagliato."
  },
  {
    role: "game-feel",
    character: "Dominic",
    verb: "tempero",
    emoji: "🔩",
    quote: "Un motore non mente: o gira, o non gira."
  },
  {
    role: "game-critic",
    character: "Solf J. Kimblee",
    verb: "confringo",
    emoji: "💣",
    quote: "Ogni struttura ha un punto in cui cede."
  },

  // Scout Squad
  {
    role: "scout-orch",
    character: "Ling Yao",
    verb: "exploro",
    emoji: "🐉",
    quote: "Il tempo non aspetta nessuno."
  },
  {
    role: "scout-tools",
    character: "Tim Marcoh",
    verb: "indago",
    emoji: "🔬",
    quote: "Ho letto talmente tanti libri che ormai li ricordo a memoria."
  },
  {
    role: "scout-design",
    character: "May Chang",
    verb: "pervestigo",
    emoji: "🐼",
    quote: "Ogni libro al suo posto, e ogni lacuna alla sua skill."
  }
];

export function getAgentsByRole(role: string): FMAAgent[] {
  return FMA_AGENTS.filter(agent => agent.role === role);
}

export function getAgentByCharacter(character: string): FMAAgent | undefined {
  return FMA_AGENTS.find(agent => agent.character === character);
}