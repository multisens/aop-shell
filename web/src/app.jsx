import { Route, Routes } from 'react-router-dom';
import SCREENS from '../../src/screens.json';
import TvPage from './tv/tv-page.jsx';
import ProfileManager from './screens/profile-manager/profile-manager.jsx';
import ProfileForm from './screens/profile-manager/profile-form.jsx';
import ApplicationCatalog from './screens/application-catalog/application-catalog.jsx';
import BootstrapApplication from './screens/bootstrap-application/bootstrap-application.jsx';
import ProgramGuide from './screens/service-guide/program-guide.jsx';
import ContentGuide from './screens/service-guide/content-guide.jsx';
import AuthorizationHistory from './screens/access-panel/authorization-history.jsx';

// The pages of the shell, one route each, at the URLs of src/screens.json.
export default function App() {
    return (
        <Routes>
            <Route path={SCREENS.tvPage} element={<TvPage />} />
            <Route path={SCREENS.profileManager} element={<ProfileManager />} />
            <Route path={SCREENS.profileManagerNew} element={<ProfileForm />} />
            <Route path={SCREENS.applicationCatalog} element={<ApplicationCatalog />} />
            <Route path={SCREENS.bootstrapApplication} element={<BootstrapApplication />} />
            <Route path={SCREENS.epg} element={<ProgramGuide />} />
            <Route path={SCREENS.ecg} element={<ContentGuide />} />
            <Route path={SCREENS.accessPanel} element={<AuthorizationHistory />} />
        </Routes>
    );
}
