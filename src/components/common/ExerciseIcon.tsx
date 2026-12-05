import {
  Anchor,
  AudioWaveform,
  BookOpenCheck,
  Eraser,
  Eye,
  FlaskConical,
  Grid2X2,
  Grid3X3,
  Hash,
  Layers,
  ListOrdered,
  Music2,
  Puzzle,
  Search,
  Sparkles,
  Type,
  Zap,
} from 'lucide-react';

interface ExerciseIconProps {
  name: string;
  className?: string;
}

export function ExerciseIcon({ name, className = 'w-5 h-5' }: ExerciseIconProps) {
  switch (name) {
    case 'Puzzle':
      return <Puzzle className={className} />;
    case 'Eraser':
      return <Eraser className={className} />;
    case 'Type':
      return <Type className={className} />;
    case 'Search':
      return <Search className={className} />;
    case 'ListOrdered':
      return <ListOrdered className={className} />;
    case 'Zap':
      return <Zap className={className} />;
    case 'BookOpenCheck':
      return <BookOpenCheck className={className} />;
    case 'Music2':
      return <Music2 className={className} />;
    case 'Layers':
      return <Layers className={className} />;
    case 'Grid3X3':
      return <Grid3X3 className={className} />;
    case 'Grid2X2':
      return <Grid2X2 className={className} />;
    case 'AudioWaveform':
      return <AudioWaveform className={className} />;
    case 'Hash':
      return <Hash className={className} />;
    case 'Anchor':
      return <Anchor className={className} />;
    case 'Eye':
      return <Eye className={className} />;
    case 'FlaskConical':
      return <FlaskConical className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}
