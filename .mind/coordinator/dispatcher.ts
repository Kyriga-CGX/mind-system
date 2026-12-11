import { FMA_AGENTS, FMAAgent, getAgentsByRole } from "./fma-agents.js";

export interface DispatchInput {
  role: string;
  task: string;
  files: string[];
  barraPath: string;
  /** Local-model mode: compact brief, no character, no quotes. */
  localModel?: boolean;
  /** Global barra path; defaults to ~/.config/opencode/mind/barra.md. */
  barraGlobalPath?: string;
  /** Measurable acceptance criteria for the compact brief. */
  acceptance?: string[];
  /** Command that proves the work. */
  verifyCommand?: string;
  /** Interfaces that must not change. */
  frozenInterfaces?: string[];
}

export interface SubagentPrompt {
  agent: string;
  prompt: string;
  verb: string;
  emoji: string;
  signature: string;
}

const DEFAULT_ACCEPTANCE = [
  "il comando di verifica esce con codice 0",
  "l'output rilevante è citato nella risposta",
];

const DEFAULT_VERIFY = "npm test";

const QUOTES = [
  "Per ottenere qualcosa, bisogna pagare un prezzo equivalente.",
  "Non esiste una verità assoluta.",
  "Un alchimista osserva, analizza, e solo allora agisce.",
  "Ho rinunciato a molto, ma non a ciò che conta.",
  "Il segreto è non farsi vedere faticare.",
  "È il colore del fuoco che brucia.",
  "Le persone non possono guadagnare qualcosa senza rinunciare a qualcos'altro.",
  "Se non ci credi, non lo vedrai mai.",
  "La verità è davanti ai tuoi occhi: guardala.",
  "Il coraggio di guardare la verità è il primo passo.",
  "Un problema si risolve con la testa, non con la forza bruta.",
  "La perfezione si raggiunge solo con pazienza e precisione.",
  "Non fermarti finché il lavoro non è fatto bene.",
  "Ogni cosa ha il suo prezzo; scegli bene cosa pagare.",
  "Distruggi per ricostruire meglio.",
  "Il tempo non aspetta nessuno.",
  "Le fondamenta vengono prima di tutto.",
  "Non esistono scorciatoie: solo la strada giusta.",
  "La forza senza disciplina è solo caos.",
  "Ogni errore è una lezione in attesa di essere letta.",
  "Una partita si vince con la posizione, non con la mossa più rumorosa.",
  "Un lavoro fatto su misura dura più di uno fatto in serie.",
  "Posso prendere qualunque forma, ma non perdo la mia.",
  "Le parole giuste non hanno bisogno di spiegazioni.",
  "Proteggere le persone viene prima di ogni ordine.",
  "I miei occhi vedono tutto: anche ciò che vorresti nascondere.",
  "Finché ci si diverte, non si sbaglia mai del tutto.",
  "Ogni libro al suo posto, e ogni lacuna alla sua skill.",
  "La vittoria si prepara prima della battaglia.",
  "La bellezza è una forma di forza.",
  "Un'interfaccia è un ordine: se va spiegata, è un ordine sbagliato.",
  "Un motore non mente: o gira, o non gira.",
  "Ogni struttura ha un punto in cui cede.",
  "Ho letto talmente tanti libri che ormai li ricordo a memoria."
];

export class Dispatcher {
  private roleRotationIndex: Map<string, number> = new Map();

  dispatch(input: DispatchInput): SubagentPrompt {
    if (input.localModel) {
      return {
        agent: "builder",
        prompt: buildCompactBrief(input),
        verb: "",
        emoji: "",
        signature: "builder",
      };
    }

    const agent = this.getNextAgentForRole(input.role);
    const includeQuote = Math.random() < 0.3;

    const prompt = this.buildPrompt(input, agent, includeQuote);
    const signature = `${agent.emoji} ${agent.character} ${agent.verb}`;

    return {
      agent: agent.character,
      prompt,
      verb: agent.verb,
      emoji: agent.emoji,
      signature
    };
  }

  private getNextAgentForRole(role: string): FMAAgent {
    const agents = getAgentsByRole(role);
    if (agents.length === 0) {
      throw new Error(`No agents found for role: ${role}`);
    }

    const currentIndex = this.roleRotationIndex.get(role) ?? 0;
    const agent = agents[currentIndex];
    
    this.roleRotationIndex.set(role, (currentIndex + 1) % agents.length);
    
    return agent;
  }

  private buildPrompt(input: DispatchInput, agent: FMAAgent, includeQuote: boolean): string {
    const lines: string[] = [];
    
    lines.push(`**Agente**: ${agent.emoji} ${agent.character} (${input.role})`);
    lines.push(`**Verbo**: ${agent.verb}`);
    lines.push("");
    lines.push(`**Task**: ${input.task}`);
    lines.push("");
    
    if (input.files.length > 0) {
      lines.push(`**File coinvolti**:`);
      for (const file of input.files) {
        lines.push(`- ${file}`);
      }
      lines.push("");
    }
    
    lines.push(`**Barra progetto**: ${input.barraPath || "(nessuna)"}`);
    const globalBarraPath =
      input.barraGlobalPath || "~/.config/opencode/mind/barra.md";
    lines.push(`**Barra globale**: ${globalBarraPath}`);
    lines.push("");
    
    lines.push("**Istruzioni**:");
    lines.push("- Leggi la barra progetto e globale prima di agire");
    lines.push("- Dichiarra la rotta (INTENT/STAGE) prima di iniziare");
    lines.push("- Carica la skill appropriata con `skill` tool");
    lines.push("- Verifica il risultato con comandi reali prima di consegnare");
    lines.push("- Niente codice senza design approvato; niente fix senza root cause");
    lines.push("");
    
    if (includeQuote) {
      const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
      lines.push(`> ${quote}`);
      lines.push("");
    }
    
    lines.push("---");
    lines.push(`*Dispatched by Coordinator — ${agent.character} ${agent.verb}*`);
    
    return lines.join("\n");
  }

  resetRotation(role?: string): void {
    if (role) {
      this.roleRotationIndex.delete(role);
    } else {
      this.roleRotationIndex.clear();
    }
  }

  getCurrentIndex(role: string): number {
    return this.roleRotationIndex.get(role) ?? 0;
  }
}

export const dispatcher = new Dispatcher();

/**
 * Compact brief for local models: objective, allowed files, frozen interfaces,
 * acceptance criteria and the command that proves it. No persona, no quotes.
 */
export function buildCompactBrief(input: DispatchInput): string {
  const acceptance = input.acceptance?.length ? input.acceptance : DEFAULT_ACCEPTANCE;
  const verify = input.verifyCommand || DEFAULT_VERIFY;
  const files = input.files.length > 0 ? input.files.join(", ") : "(nessuno: read-only)";
  const frozen = input.frozenInterfaces?.length
    ? input.frozenInterfaces.join(", ")
    : "(nessuna)";

  const lines = [
    `OBIETTIVO: ${input.task}`,
    `FILE CONSENTITI: ${files}`,
    `INTERFACCE CONGELATE: ${frozen}`,
    `CRITERI DI ACCETTAZIONE: ${acceptance.join(" · ")}`,
    `VERIFICA: ${verify}`,
    "REGOLE: un solo builder; niente TODO o stub nei percorsi critici; cita l'output.",
  ];

  return lines.join("\n");
}

export function briefChars(input: DispatchInput): number {
  return input.localModel ? buildCompactBrief(input).length : 0;
}