//! The menu at the top of the screen, which only macOS has.

use tauri::{
    AppHandle, Runtime,
    menu::{Menu, MenuItemKind},
};

/// Tauri's usual menu, with the name of the app. macOS would call it like the file of the program,
/// which is `app-desktop` during development.
#[cfg_attr(
    not(target_os = "macos"),
    expect(
        dead_code,
        reason = "compiled everywhere, so that CI on Linux checks it"
    )
)]
pub(crate) fn named<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let menu = Menu::default(app)?;
    if let Some(MenuItemKind::Submenu(about_the_app)) = menu.items()?.first() {
        for item in about_the_app.items()? {
            if let MenuItemKind::Predefined(item) = item
                && let Some(text) = rename(&item.text()?, &app.package_info().name)
            {
                item.set_text(text)?;
            }
        }
    }
    Ok(menu)
}

/// The text of an item that names the app, with this name instead. None for others.
fn rename(text: &str, name: &str) -> Option<String> {
    let (verb, named) = text.split_once(' ')?;
    let names_the_app = ["About", "Hide", "Quit"].contains(&verb) && named != "Others";
    names_the_app.then(|| format!("{verb} {name}"))
}

#[cfg(test)]
mod tests {
    use super::rename;

    #[test]
    fn renames_only_what_names_the_app() {
        let renamed = |text| rename(text, "Audio Noter");
        assert_eq!(
            renamed("About app-desktop").as_deref(),
            Some("About Audio Noter")
        );
        assert_eq!(
            renamed("Quit Audio Noter").as_deref(),
            Some("Quit Audio Noter")
        );
        for text in ["Hide Others", "Show All", "Services", ""] {
            assert_eq!(renamed(text), None, "{text:?}");
        }
    }
}
