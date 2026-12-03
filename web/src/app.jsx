import { Route, Routes } from 'react-router-dom';
import SCREENS from '../../src/screens.json';
import TvPage from './tv/tv-page.jsx';

// The pages of the shell, one route each, at the URLs of src/screens.json.
export default function App() {
    return (
        <Routes>
            <Route path={SCREENS.tvPage} element={<TvPage />} />
        </Routes>
    );
}
