/**
 * The demonstration data of the captures, in both languages (section 4.1). Fictional: "Maria" and
 * five classmates; no real person, no real file. Keys of the database (colors, icons, kinds, sound
 * ids) stay as the app stores them.
 */

export type Lang = "pt" | "en";

export interface DemoSubject {
  key: string;
  name: string;
  color: string;
  icon: string;
  professor: string;
  topics: { title: string; done: boolean }[];
  slots: { day: number; start: string; lab: boolean; room?: string }[];
}

export interface DemoData {
  name: string;
  institution: string;
  subjects: DemoSubject[];
  /** Assessments: subject key, title, kind, days from today. */
  assessments: {
    subject: string;
    title: string;
    kind: string;
    inDays: number;
  }[];
  goals: {
    title: string;
    subject: string | null;
    minutes: number;
    done: boolean;
  }[];
  /** The summary already made (scene 4b), on the anatomy subject. */
  summary: {
    file: string;
    title: string;
    topics: { title: string; points: string[] }[];
    terms: { term: string; definition: string }[];
  };
  /** The quiz (scenes 4c and 4d). */
  test: {
    title: string;
    questions: {
      topic: string;
      difficulty: "facil" | "medio" | "dificil";
      statement: string;
      options: string[];
      answer: number;
      explanation: string;
    }[];
  };
  /** Words the pen writes in the notebook (scene 5). */
  handwriting: string;
  notebookTitle: string;
  /** The PDF sent in Arquivos (scene 4a): 12 pages written for the video. */
  pdf: {
    file: string;
    title: string;
    pages: { heading: string; body: string }[];
  };
  classmates: { name: string; focusMinutes: number; goals: number }[];
  groupName: string;
}

const anatomyPagesPt = [
  [
    "Sistema esquelético",
    "O esqueleto humano adulto tem 206 ossos, divididos em esqueleto axial e apendicular.",
  ],
  [
    "Funções dos ossos",
    "Sustentação, proteção dos órgãos, movimento, reserva de minerais e produção de células do sangue.",
  ],
  [
    "Esqueleto axial",
    "Reúne 80 ossos: crânio, coluna vertebral, costelas e esterno.",
  ],
  [
    "Esqueleto apendicular",
    "Reúne 126 ossos: membros superiores e inferiores e as cinturas que os prendem ao tronco.",
  ],
  [
    "Classificação",
    "Os ossos podem ser longos, curtos, planos, irregulares ou sesamoides.",
  ],
  [
    "Osso longo",
    "A diáfise é o corpo do osso; as epífises são as extremidades, recobertas por cartilagem.",
  ],
  [
    "Tecido ósseo",
    "Os osteoblastos produzem a matriz, os osteócitos a mantêm e os osteoclastos a reabsorvem.",
  ],
  [
    "Osso compacto e esponjoso",
    "O compacto forma a parede dos ossos; o esponjoso guarda a medula vermelha.",
  ],
  [
    "Ossificação",
    "A ossificação endocondral substitui um molde de cartilagem por osso.",
  ],
  [
    "Crescimento",
    "A placa epifisária permite o crescimento em comprimento até o fim da adolescência.",
  ],
  [
    "Remodelação",
    "O osso é renovado ao longo da vida, em equilíbrio entre formação e reabsorção.",
  ],
  [
    "Fêmur",
    "É o maior e mais resistente osso do corpo, entre o quadril e o joelho.",
  ],
] as const;

const anatomyPagesEn = [
  [
    "Skeletal system",
    "The adult human skeleton has 206 bones, divided into the axial and appendicular skeleton.",
  ],
  [
    "What bones do",
    "Support, protection of organs, movement, mineral storage and the making of blood cells.",
  ],
  [
    "Axial skeleton",
    "It has 80 bones: the skull, the spine, the ribs and the sternum.",
  ],
  [
    "Appendicular skeleton",
    "It has 126 bones: the arms and legs and the girdles that join them to the trunk.",
  ],
  ["Bone types", "Bones can be long, short, flat, irregular or sesamoid."],
  [
    "Long bones",
    "The diaphysis is the shaft of the bone; the epiphyses are its ends, covered by cartilage.",
  ],
  [
    "Bone tissue",
    "Osteoblasts build the matrix, osteocytes maintain it and osteoclasts break it down.",
  ],
  [
    "Compact and spongy bone",
    "Compact bone forms the walls of bones; spongy bone holds the red marrow.",
  ],
  [
    "Ossification",
    "Endochondral ossification replaces a cartilage model with bone.",
  ],
  [
    "Growth",
    "The growth plate lets bones grow in length until the end of adolescence.",
  ],
  [
    "Remodeling",
    "Bone is renewed throughout life, balancing formation and resorption.",
  ],
  [
    "Femur",
    "It is the longest and strongest bone in the body, between the hip and the knee.",
  ],
] as const;

const toPages = (pages: readonly (readonly [string, string])[]) =>
  pages.map(([heading, body]) => ({ heading, body }));

export const DATA: Record<Lang, DemoData> = {
  pt: {
    name: "Maria",
    institution: "Universidade Exemplo",
    subjects: [
      {
        key: "anatomia",
        name: "Anatomia Humana",
        color: "celeste",
        icon: "person-standing",
        professor: "Profa. Helena Rocha",
        topics: [
          { title: "Sistema esquelético", done: true },
          { title: "Articulações", done: true },
          { title: "Sistema muscular", done: false },
          { title: "Sistema nervoso", done: false },
        ],
        slots: [
          { day: 1, start: "08:00", lab: false, room: "Sala 204" },
          { day: 3, start: "14:00", lab: true, room: "Lab. 2" },
        ],
      },
      {
        key: "bioquimica",
        name: "Bioquímica",
        color: "rosa",
        icon: "flask-conical",
        professor: "Prof. Rafael Lima",
        topics: [
          { title: "Aminoácidos e proteínas", done: true },
          { title: "Enzimas", done: true },
          { title: "Metabolismo de carboidratos", done: false },
        ],
        slots: [{ day: 2, start: "10:00", lab: false, room: "Sala 110" }],
      },
      {
        key: "imunologia",
        name: "Imunologia",
        color: "verde",
        icon: "shield",
        professor: "Profa. Lúcia Prado",
        topics: [
          { title: "Imunidade inata", done: true },
          { title: "Anticorpos", done: false },
          { title: "Vacinas", done: false },
        ],
        slots: [{ day: 4, start: "08:00", lab: false }],
      },
      {
        key: "fisiologia",
        name: "Fisiologia",
        color: "amarelo",
        icon: "heart-pulse",
        professor: "Prof. André Nunes",
        topics: [
          { title: "Sistema cardiovascular", done: true },
          { title: "Sistema respiratório", done: false },
        ],
        slots: [{ day: 5, start: "10:00", lab: false }],
      },
      {
        key: "histologia",
        name: "Histologia",
        color: "lilas",
        icon: "microscope",
        professor: "Profa. Bruna Alves",
        topics: [
          { title: "Tecido epitelial", done: true },
          { title: "Tecido conjuntivo", done: false },
        ],
        slots: [{ day: 2, start: "14:00", lab: true, room: "Lab. 1" }],
      },
      {
        key: "microbiologia",
        name: "Microbiologia",
        color: "turquesa",
        icon: "bug",
        professor: "Prof. Caio Mendes",
        topics: [
          { title: "Bactérias", done: false },
          { title: "Vírus", done: false },
        ],
        slots: [{ day: 4, start: "14:00", lab: true }],
      },
    ],
    assessments: [
      { subject: "anatomia", title: "P1", kind: "prova", inDays: 3 },
      { subject: "bioquimica", title: "P1", kind: "prova", inDays: 6 },
      {
        subject: "imunologia",
        title: "Seminário",
        kind: "seminario",
        inDays: 8,
      },
      {
        subject: "fisiologia",
        title: "Prova prática",
        kind: "pratica",
        inDays: 11,
      },
    ],
    goals: [
      {
        title: "Revisar ossos do crânio",
        subject: "anatomia",
        minutes: 45,
        done: true,
      },
      {
        title: "Resumo de enzimas",
        subject: "bioquimica",
        minutes: 30,
        done: false,
      },
      {
        title: "Teste de imunidade inata",
        subject: "imunologia",
        minutes: 25,
        done: false,
      },
    ],
    summary: {
      file: "Aula 07 · Ossos.pdf",
      title: "Sistema esquelético",
      topics: [
        {
          title: "Organização do esqueleto",
          points: [
            "O esqueleto adulto tem 206 ossos.",
            "O esqueleto axial reúne 80 ossos; o apendicular, 126.",
          ],
        },
        {
          title: "Tecido ósseo",
          points: [
            "Os osteoblastos produzem a matriz óssea.",
            "Os osteoclastos reabsorvem o osso.",
            "O osso esponjoso guarda a medula vermelha.",
          ],
        },
        {
          title: "Crescimento e remodelação",
          points: [
            "A ossificação endocondral substitui a cartilagem por osso.",
            "A placa epifisária permite o crescimento em comprimento.",
          ],
        },
      ],
      terms: [
        { term: "Diáfise", definition: "O corpo de um osso longo." },
        { term: "Epífise", definition: "A extremidade de um osso longo." },
      ],
    },
    test: {
      title: "Sistema esquelético · revisão",
      questions: [
        {
          topic: "Ossos",
          difficulty: "facil",
          statement: "Quantos ossos tem o esqueleto humano adulto?",
          options: ["186", "206", "216", "226"],
          answer: 1,
          explanation: "O esqueleto adulto tem 206 ossos.",
        },
        {
          topic: "Ossos",
          difficulty: "medio",
          statement: "Qual é o maior osso do corpo humano?",
          options: ["Úmero", "Tíbia", "Fêmur", "Rádio"],
          answer: 2,
          explanation: "O fêmur é o maior e mais resistente osso do corpo.",
        },
        {
          topic: "Tecido ósseo",
          difficulty: "medio",
          statement: "Qual célula reabsorve o tecido ósseo?",
          options: ["Osteoblasto", "Osteócito", "Osteoclasto", "Condrócito"],
          answer: 2,
          explanation: "Os osteoclastos reabsorvem a matriz óssea.",
        },
        {
          topic: "Crescimento",
          difficulty: "dificil",
          statement:
            "Onde acontece o crescimento em comprimento dos ossos longos?",
          options: [
            "Diáfise",
            "Placa epifisária",
            "Periósteo",
            "Medula amarela",
          ],
          answer: 1,
          explanation:
            "A placa epifisária permite o crescimento até o fim da adolescência.",
        },
      ],
    },
    handwriting: "Sistema esquelético",
    notebookTitle: "Aula 07 · Ossos",
    pdf: {
      file: "Sistema esquelético.pdf",
      title: "Sistema esquelético",
      pages: toPages(anatomyPagesPt),
    },
    classmates: [
      { name: "Júlia", focusMinutes: 420, goals: 9 },
      { name: "Carol", focusMinutes: 300, goals: 7 },
      { name: "Bia", focusMinutes: 210, goals: 5 },
      { name: "Ana", focusMinutes: 150, goals: 4 },
      { name: "Duda", focusMinutes: 90, goals: 2 },
    ],
    groupName: "Biomedicina 3º semestre",
  },
  en: {
    name: "Maria",
    institution: "Example University",
    subjects: [
      {
        key: "anatomia",
        name: "Human Anatomy",
        color: "celeste",
        icon: "person-standing",
        professor: "Dr. Helen Rocha",
        topics: [
          { title: "Skeletal system", done: true },
          { title: "Joints", done: true },
          { title: "Muscular system", done: false },
          { title: "Nervous system", done: false },
        ],
        slots: [
          { day: 1, start: "08:00", lab: false, room: "Room 204" },
          { day: 3, start: "14:00", lab: true, room: "Lab 2" },
        ],
      },
      {
        key: "bioquimica",
        name: "Biochemistry",
        color: "rosa",
        icon: "flask-conical",
        professor: "Dr. Rafael Lima",
        topics: [
          { title: "Amino acids and proteins", done: true },
          { title: "Enzymes", done: true },
          { title: "Carbohydrate metabolism", done: false },
        ],
        slots: [{ day: 2, start: "10:00", lab: false, room: "Room 110" }],
      },
      {
        key: "imunologia",
        name: "Immunology",
        color: "verde",
        icon: "shield",
        professor: "Dr. Lucy Prado",
        topics: [
          { title: "Innate immunity", done: true },
          { title: "Antibodies", done: false },
          { title: "Vaccines", done: false },
        ],
        slots: [{ day: 4, start: "08:00", lab: false }],
      },
      {
        key: "fisiologia",
        name: "Physiology",
        color: "amarelo",
        icon: "heart-pulse",
        professor: "Dr. Andrew Nunes",
        topics: [
          { title: "Cardiovascular system", done: true },
          { title: "Respiratory system", done: false },
        ],
        slots: [{ day: 5, start: "10:00", lab: false }],
      },
      {
        key: "histologia",
        name: "Histology",
        color: "lilas",
        icon: "microscope",
        professor: "Dr. Bruna Alves",
        topics: [
          { title: "Epithelial tissue", done: true },
          { title: "Connective tissue", done: false },
        ],
        slots: [{ day: 2, start: "14:00", lab: true, room: "Lab 1" }],
      },
      {
        key: "microbiologia",
        name: "Microbiology",
        color: "turquesa",
        icon: "bug",
        professor: "Dr. Caio Mendes",
        topics: [
          { title: "Bacteria", done: false },
          { title: "Viruses", done: false },
        ],
        slots: [{ day: 4, start: "14:00", lab: true }],
      },
    ],
    assessments: [
      { subject: "anatomia", title: "Midterm", kind: "prova", inDays: 3 },
      { subject: "bioquimica", title: "Midterm", kind: "prova", inDays: 6 },
      { subject: "imunologia", title: "Seminar", kind: "seminario", inDays: 8 },
      { subject: "fisiologia", title: "Lab exam", kind: "pratica", inDays: 11 },
    ],
    goals: [
      {
        title: "Review the skull bones",
        subject: "anatomia",
        minutes: 45,
        done: true,
      },
      {
        title: "Enzymes summary",
        subject: "bioquimica",
        minutes: 30,
        done: false,
      },
      {
        title: "Innate immunity quiz",
        subject: "imunologia",
        minutes: 25,
        done: false,
      },
    ],
    summary: {
      file: "Class 07 · Bones.pdf",
      title: "Skeletal system",
      topics: [
        {
          title: "How the skeleton is organized",
          points: [
            "The adult skeleton has 206 bones.",
            "The axial skeleton has 80 bones; the appendicular, 126.",
          ],
        },
        {
          title: "Bone tissue",
          points: [
            "Osteoblasts build the bone matrix.",
            "Osteoclasts break down bone.",
            "Spongy bone holds the red marrow.",
          ],
        },
        {
          title: "Growth and remodeling",
          points: [
            "Endochondral ossification replaces cartilage with bone.",
            "The growth plate lets bones grow in length.",
          ],
        },
      ],
      terms: [
        { term: "Diaphysis", definition: "The shaft of a long bone." },
        { term: "Epiphysis", definition: "The end of a long bone." },
      ],
    },
    test: {
      title: "Skeletal system · review",
      questions: [
        {
          topic: "Bones",
          difficulty: "facil",
          statement: "How many bones does the adult human skeleton have?",
          options: ["186", "206", "216", "226"],
          answer: 1,
          explanation: "The adult skeleton has 206 bones.",
        },
        {
          topic: "Bones",
          difficulty: "medio",
          statement: "Which is the largest bone in the human body?",
          options: ["Humerus", "Tibia", "Femur", "Radius"],
          answer: 2,
          explanation:
            "The femur is the longest and strongest bone in the body.",
        },
        {
          topic: "Bone tissue",
          difficulty: "medio",
          statement: "Which cell breaks down bone tissue?",
          options: ["Osteoblast", "Osteocyte", "Osteoclast", "Chondrocyte"],
          answer: 2,
          explanation: "Osteoclasts break down the bone matrix.",
        },
        {
          topic: "Growth",
          difficulty: "dificil",
          statement: "Where do long bones grow in length?",
          options: ["Diaphysis", "Growth plate", "Periosteum", "Yellow marrow"],
          answer: 1,
          explanation:
            "The growth plate allows growth until the end of adolescence.",
        },
      ],
    },
    handwriting: "Skeletal system",
    notebookTitle: "Class 07 · Bones",
    pdf: {
      file: "Skeletal system.pdf",
      title: "Skeletal system",
      pages: toPages(anatomyPagesEn),
    },
    classmates: [
      { name: "Júlia", focusMinutes: 420, goals: 9 },
      { name: "Carol", focusMinutes: 300, goals: 7 },
      { name: "Bia", focusMinutes: 210, goals: 5 },
      { name: "Ana", focusMinutes: 150, goals: 4 },
      { name: "Duda", focusMinutes: 90, goals: 2 },
    ],
    groupName: "Biomedicine, 3rd semester",
  },
};
