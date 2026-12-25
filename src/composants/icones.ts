import { BookOpen, Clapperboard, Gamepad2, MonitorPlay, Sparkles, type LucideIcon } from 'lucide-react'
import type { TypeOeuvre } from '../modele'

export const ICONE_TYPE: Record<TypeOeuvre, LucideIcon> = { film: Clapperboard, serie: MonitorPlay, jeu: Gamepad2, manga: BookOpen, anime: Sparkles }
