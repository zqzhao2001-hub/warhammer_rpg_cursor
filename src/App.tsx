import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './routes/Home';
import NewCampaign from './routes/NewCampaign';
import CharacterCreate from './routes/CharacterCreate';
import GameRoom from './routes/GameRoom';
import Legacy from './routes/Legacy';
import Saves from './routes/Saves';
import About from './routes/About';
import NotFound from './routes/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/new" element={<NewCampaign />} />
        <Route path="/character-create" element={<CharacterCreate />} />
        <Route path="/game" element={<GameRoom />} />
        <Route path="/legacy" element={<Legacy />} />
        <Route path="/saves" element={<Saves />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
