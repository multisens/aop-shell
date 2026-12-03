// The frame of the EPG and the ECG: the menu of the platform screens, the
// focus over the menu and the rows of the guide, and Back to the screen
// before the guide.
import { act } from '../../common/api.js';
import { useFocusGrid } from '../../common/use-focus-grid.js';
import { useBack } from '../../common/use-back.js';
import Screen from '../../common/screen.jsx';
import ScreenHeader from '../../common/screen-header.jsx';
import MenuBar, { MENU_ITEMS } from '../../common/menu-bar.jsx';
import { openMenuItem } from '../../common/menu-actions.js';

// menu: the id of the menu item of the guide; rows: the rows of focusable
// ids of the guide; onSelect(id) for an id of them.
export default function GuideScreen({ menu, rows, onSelect, children }) {
    const [focused] = useFocusGrid([MENU_ITEMS.map((item) => item.id), ...rows], (id) => {
        if (!openMenuItem(id)) {
            onSelect(id);
        }
    }, menu);
    useBack(() => {
        act('service-guide', 'back');
        return true;
    });
    return (
        <Screen header={<ScreenHeader><MenuBar current={menu} focused={focused} /></ScreenHeader>}>
            {children(focused)}
        </Screen>
    );
}
