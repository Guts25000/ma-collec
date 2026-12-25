//! La partie Rust de Ma Collec' : elle ouvre la fenêtre, crée la base SQLite et
//! prête à l'interface (en TypeScript, dans src/) ce qu'une page web ne peut pas faire seule.

use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Chaque migration n'est lancée qu'une fois. Pour ajouter quelque chose plus tard :
    // on ajoute une migration à la suite, on ne modifie jamais les anciennes.
    // La base refuse de s'ouvrir si une ancienne migration a changé, même d'un caractère invisible. Or Git
    // écrit les fins de ligne autrement sur Windows : on les remet toujours pareil, où que l'appli soit fabriquée.
    let migration = |version, description, texte: &str| Migration {
        version,
        description,
        sql: Box::leak(texte.replace("\r\n", "\n").into_boxed_str()),
        kind: MigrationKind::Up,
    };
    let migrations = vec![
        migration(1, "tables de départ", include_str!("../migrations/1_depart.sql")),
        migration(2, "étagères, profil et images", include_str!("../migrations/2_etageres.sql")),
    ];

    #[allow(unused_mut)]
    let mut appli = tauri::Builder::default();

    #[cfg(desktop)]
    {
        use tauri::Manager;
        appli = appli
            // si l'appli est déjà ouverte, on montre sa fenêtre au lieu d'en ouvrir une deuxième
            .plugin(tauri_plugin_single_instance::init(|app, _, _| {
                if let Some(fenetre) = app.get_webview_window("main") {
                    let _ = fenetre.unminimize();
                    let _ = fenetre.set_focus();
                }
            }))
            .plugin(tauri_plugin_window_state::Builder::default().build())
            // mises à jour : télécharge la nouvelle version, vérifie sa signature, puis relance l'appli
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_process::init());
    }

    appli
        .plugin(tauri_plugin_http::init()) // requêtes vers les catalogues et la synchro
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:macollec.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_opener::init()) // ouvrir un lien dans le navigateur
        .plugin(tauri_plugin_dialog::init()) // fenêtre « Enregistrer sous »
        .plugin(tauri_plugin_fs::init()) // écrire le fichier de sauvegarde
        .run(tauri::generate_context!())
        .expect("Ma Collec' n'a pas pu démarrer");
}
