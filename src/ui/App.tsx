import { FlightScreen } from './Flight';
import { useGame, type Game } from './game';
import { Hangar } from './Hangar';
import { ResultScreen } from './Result';
import { Title } from './Title';

export function App({ game }: { game: Game }) {
  const { screen, flight, result } = useGame(game);
  if (screen === 'hangar') return <Hangar game={game} />;
  if (screen === 'flight' && flight) return <FlightScreen game={game} />;
  if (screen === 'result' && result) return <ResultScreen game={game} />;
  return <Title game={game} />;
}
