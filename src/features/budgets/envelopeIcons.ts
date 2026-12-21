import {
  Baby,
  Bike,
  BookOpen,
  BriefcaseBusiness,
  Bus,
  Camera,
  Car,
  CircleHelp,
  Coffee,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  Lightbulb,
  Music2,
  PawPrint,
  PiggyBank,
  Plane,
  ShieldPlus,
  ShoppingBag,
  Smartphone,
  Target,
  UtensilsCrossed,
  Wallet,
  Waves,
  Zap,
  type LucideIcon,
} from 'lucide-react'

/** Chaves estáveis guardadas em Category.icon (a DB já possui este campo). */
export const ENVELOPE_ICONS: readonly { key: string; label: string; Icon: LucideIcon }[] = [
  { key: 'wallet', label: 'Carteira', Icon: Wallet },
  { key: 'target', label: 'Objectivo', Icon: Target },
  { key: 'smartphone', label: 'Telefone', Icon: Smartphone },
  { key: 'laptop', label: 'Computador', Icon: Laptop },
  { key: 'house', label: 'Casa', Icon: House },
  { key: 'food', label: 'Alimentação', Icon: UtensilsCrossed },
  { key: 'bus', label: 'Transporte', Icon: Bus },
  { key: 'car', label: 'Carro', Icon: Car },
  { key: 'plane', label: 'Viagem', Icon: Plane },
  { key: 'bike', label: 'Bicicleta', Icon: Bike },
  { key: 'school', label: 'Educação', Icon: GraduationCap },
  { key: 'book', label: 'Livros', Icon: BookOpen },
  { key: 'health', label: 'Saúde', Icon: HeartPulse },
  { key: 'emergency', label: 'Emergência', Icon: ShieldPlus },
  { key: 'shopping', label: 'Compras', Icon: ShoppingBag },
  { key: 'saving', label: 'Poupança', Icon: PiggyBank },
  { key: 'gift', label: 'Presente', Icon: Gift },
  { key: 'energy', label: 'Energia', Icon: Zap },
  { key: 'work', label: 'Trabalho', Icon: BriefcaseBusiness },
  { key: 'camera', label: 'Câmara', Icon: Camera },
  { key: 'music', label: 'Música', Icon: Music2 },
  { key: 'games', label: 'Jogos', Icon: Gamepad2 },
  { key: 'sport', label: 'Desporto', Icon: Dumbbell },
  { key: 'baby', label: 'Bebé', Icon: Baby },
  { key: 'pet', label: 'Animal', Icon: PawPrint },
  { key: 'beach', label: 'Praia', Icon: Waves },
  { key: 'coffee', label: 'Café', Icon: Coffee },
  { key: 'idea', label: 'Ideia', Icon: Lightbulb },
  { key: 'other', label: 'Outro', Icon: CircleHelp },
]

function plain(text: string): string {
  return text
    .toLocaleLowerCase('pt')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Sugestão, não uma classificação rígida: nomes desconhecidos também são válidos. */
export function suggestEnvelopeIcon(name: string, isGoal = false): string {
  const n = plain(name)
  const rules: readonly [RegExp, string][] = [
    [/telefon|telemovel|celular|iphone|android|smartphone|internet|dados/, 'smartphone'],
    [/computador|portatil|laptop|pc\b|tablet/, 'laptop'],
    [/aliment|rancho|comida|mercado|refeic/, 'food'],
    [/transporte|chapa|autocarro|machimbombo/, 'bus'],
    [/carro|viatura|combustivel|gasolina|moto/, 'car'],
    [/casa|renda|aluguer|terreno|construc/, 'house'],
    [/viagem|ferias|feria|aviao|passagem/, 'plane'],
    [/escola|educac|propina|universidade|curso/, 'school'],
    [/saude|medic|hospital|consulta/, 'health'],
    [/emergen|imprevisto|seguranca/, 'emergency'],
    [/poup|reserva|reforma/, 'saving'],
    [/presente|festa|aniversario|casamento/, 'gift'],
    [/energia|luz|eletricidade/, 'energy'],
    [/roupa|compras|sapato/, 'shopping'],
    [/livro|leitura/, 'book'],
    [/biciclet/, 'bike'],
    [/camera|fotograf/, 'camera'],
    [/musica|guitarra/, 'music'],
    [/jogo|playstation|console/, 'games'],
    [/ginásio|ginasio|desporto|treino/, 'sport'],
    [/bebe|filho|crianca/, 'baby'],
    [/animal|cao|gato|pet/, 'pet'],
    [/praia|mar/, 'beach'],
    [/negocio|trabalho|empresa/, 'work'],
  ]
  return rules.find(([pattern]) => pattern.test(n))?.[1] ?? (isGoal ? 'target' : 'wallet')
}

export function getEnvelopeIcon(
  saved: string | undefined,
  name: string,
  isGoal = false,
): LucideIcon {
  const choice = ENVELOPE_ICONS.find((item) => item.key === saved)
  const fallback = suggestEnvelopeIcon(name, isGoal)
  return (choice ?? ENVELOPE_ICONS.find((item) => item.key === fallback))?.Icon ?? Wallet
}
