import { PlaygroundShell } from './components/PlaygroundShell';
import { getTrack, listTracks, registerTrack } from './core/registry';
import { gitTrack } from './tracks/git';

function ensureTracksRegistered() {
  if (!getTrack(gitTrack.id)) {
    registerTrack(gitTrack);
  }
  return listTracks();
}

export function App() {
  const tracks = ensureTracksRegistered();
  return <PlaygroundShell tracks={tracks} initialTrackId={gitTrack.id} />;
}

export default App;
