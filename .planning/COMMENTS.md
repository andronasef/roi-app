# Owner comments — 2026-11-26

Feedback from Andrew after testing on device. Not yet prioritized or scheduled.

## Performance
- **ليا أنا is slow to open:** entering it shows a loading state for about 3 seconds before the screen becomes usable. Find the cause and make it open instantly.

## Buttons (app-wide)
- **Duplicate plus on add buttons:** many add buttons show both a `+` icon and a "+"/«زائد» character in the label. Keep the icon and remove the plus from the text everywhere.
- **Missing icon on the save button:** in the add flow, the save («حفظ») button seems to have an icon that disappears when the button is filled/coloured (icon colour likely matches the background). Fix the icon colour on filled buttons.

## أضف عنصر شخصي (add personal item)
- **Full-screen Bible search:** tapping "Bible search" for a verse should open a full-screen search screen, with room to see results properly and a clear close button, instead of the current cramped inline view.
- **Keyboard covers the text:** when the text field is focused, the keyboard must push the content up so the whole text stays visible, including the `{الاسم}` name control, so it can be inserted while typing.
- **Name as a chip:** `{الاسم}` should be inserted as a non-editable chip/token inside the text (an atomic element, not plain text), like the admin dashboard editor.
- **Inserting the name chip:** insert it either by tapping (it goes in at the cursor) or by drag-and-drop to any position in the text.

## Settings
- **Too much on one page:** Settings feels crowded and hard to use. Turn it into a grouped list of navigation rows (iOS-style), where each section opens its own page: Tools (أدواتك), Appearance (المظهر), Reading (القراءة), Account (حسابك), and so on.
- **Tools section:** show each tool as its own row, opening a page with that tool's settings.

## Navigation / transitions
- **Inconsistent page transitions:** opening Settings has no transition but closing it animates, while روعي (About) animates both ways. Use one consistent push/pop transition for every screen, in both directions.

## Intercession (تشفع)
- **Match the Daily app:** rework intercession to match the reference app at `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily` exactly, with all its features.
- **People and prayers are separate:** the user adds people and adds prayers as different things. When adding a prayer, the user *picks* an existing person instead of typing a name.

## Dialogs / pop-ups (app-wide)
- **Pop-ups are too tight:** every pop-up shrinks to exactly fit its content, so it feels cramped on a phone. Give dialogs a consistent responsive size: a sensible minimum width and padding, and a max width on tablets, so they look right across devices.
- **Tall pop-ups:** a dialog with a lot of content should grow (up to most of the screen height) and scroll its body. Action buttons stay pinned and always visible at the bottom; they must never be cut off. Audit every existing pop-up for this.

## Carried over from the old post-S7 notes
- **First-time explainer for «اقترح للكل»:** on the first tap, explain what suggesting does (others can see this verse/name/blessing too), worded for the item type.
- **iOS back button:** was unreliable in the Phase 4 simulator UAT; re-check on device.


## Status check — 2026-11-26
- Done in code (device check pending): ليا أنا open speed, duplicate plus, save icon colour, full-screen Bible search, keyboard avoidance, settings grouped pages + per-tool rows, consistent push/pop, «اقترح للكل» explainer.
- Partial: `{الاسم}` is a protected styled token, not a true chip; no drag-and-drop insert (tap-at-cursor works). Intercession rework (people/prayers split + picker) built but not compared feature-by-feature with `/daily`. Dialogs: max width done, no min width; custom Modals not audited for pinned buttons.
- Not verified: iOS back button reliability (device re-check).
