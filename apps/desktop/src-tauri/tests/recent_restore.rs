mod common;

use common::{doc, journal, name, read_db, read_json, rev, summaries, Fixture, PROJECT_ID};
use pcbk_desktop::storage::{BackupKind, Reason};
use serde_json::Value;
use std::{fs, path::Path};

#[test]
fn restore_full_and_doc_backup_into_new_file() {
    let f = Fixture::new();
    let source = f.create("original.pcbk");
    let initial_view = r#"{"panel":"initial"}"#;
    f.store.save_view(&source.session, initial_view).unwrap();
    f.store.close(&source.session).unwrap();
    let source = f.store.open(&f.path("original.pcbk")).unwrap();
    let full = f.backups(BackupKind::Full).remove(0);
    let latest_view = r#"{"panel":"latest"}"#;
    f.store.save_view(&source.session, latest_view).unwrap();
    f.clock.set("2026-11-09T10:30:00+02:00");
    f.save(&source, 1);
    let snapshot = f.backups(BackupKind::Doc).remove(0);
    f.store.close(&source.session).unwrap();
    let original = f.path("original.pcbk");
    let original_before = fs::read(&original).unwrap();
    let full_before = fs::read(&full.file).unwrap();
    let snapshot_before = fs::read(&snapshot.file).unwrap();
    for (backup, dest, expected_rev, view) in [
        (&full, f.path("full restored.pcbk"), 0, initial_view),
        (&snapshot, f.path("doc restored.pcbk"), 1, latest_view),
    ] {
        assert!(!dest.exists());
        let restored = f.store.restore(Path::new(&backup.file), &dest).unwrap();
        assert_eq!(restored.project_id, PROJECT_ID);
        assert_eq!(
            serde_json::from_str::<Value>(&restored.doc_json).unwrap()["rev"],
            expected_rev
        );
        assert_eq!(
            serde_json::from_str::<Value>(restored.view_json.as_deref().unwrap()).unwrap(),
            serde_json::from_str::<Value>(view).unwrap()
        );
        assert!(!restored.read_only);
        f.store.close(&restored.session).unwrap();
        let db = read_db(&dest);
        let integrity: String = db
            .query_row("PRAGMA integrity_check", [], |row| row.get(0))
            .unwrap();
        assert_eq!(integrity, "ok");
        assert_eq!(rev(&db), expected_rev);
    }
    assert!(
        fs::read(&original).unwrap() == original_before,
        "original changed"
    );
    assert!(
        fs::read(&full.file).unwrap() == full_before,
        "base backup changed"
    );
    assert!(
        fs::read(&snapshot.file).unwrap() == snapshot_before,
        "document backup changed"
    );
    assert_eq!(rev(&read_db(original)), 1);
}

#[test]
fn restore_keeps_a_writable_session_and_persists_later_revision() {
    let f = Fixture::new();
    let source = f.open_with_daily_backup("original.pcbk");
    f.store.close(&source.session).unwrap();
    let backup = f.backups(BackupKind::Full).remove(0);
    let backup_before = fs::read(&backup.file).unwrap();
    let original = f.path("original.pcbk");
    let original_before = fs::read(&original).unwrap();

    let dest = f.path("restored.pcbk");
    let restored = f.store.restore(Path::new(&backup.file), &dest).unwrap();
    assert!(!restored.read_only);
    assert_eq!(
        serde_json::from_str::<Value>(&restored.doc_json).unwrap()["rev"],
        0
    );
    f.store
        .save(
            &restored.session,
            0,
            1,
            &doc(1),
            &[journal("after restore")],
        )
        .unwrap();
    f.store.close(&restored.session).unwrap();

    let reopened = f.store.open(&dest).unwrap();
    assert_eq!(reopened.project_id, PROJECT_ID);
    assert_eq!(
        serde_json::from_str::<Value>(&reopened.doc_json).unwrap()["rev"],
        1
    );
    f.store.close(&reopened.session).unwrap();
    let db = read_db(&dest);
    assert_eq!(rev(&db), 1);
    assert_eq!(summaries(&db), ["after restore"]);
    let mode: String = db
        .query_row("PRAGMA journal_mode", [], |row| row.get(0))
        .unwrap();
    assert_eq!(mode, "delete");
    assert!(
        fs::read(&original).unwrap() == original_before,
        "original changed"
    );
    assert!(
        fs::read(&backup.file).unwrap() == backup_before,
        "backup changed"
    );
}

#[test]
fn restore_rejects_path_outside_backups() {
    let f = Fixture::new();
    f.open_with_daily_backup("original.pcbk");
    let full = f.backups(BackupKind::Full).remove(0);
    let outside = f.path("outside.pcbk");
    fs::copy(&full.file, &outside).unwrap();
    let dest = f.path("untouched.pcbk");
    assert_eq!(
        f.store.restore(&outside, &dest).unwrap_err().reason,
        Reason::Unknown
    );
    assert!(!dest.exists());
}

#[test]
fn restore_rejects_original_and_other_existing_project() {
    let f = Fixture::new();
    let original = f.path("original.pcbk");
    let source = f.open_with_daily_backup("original.pcbk");
    let backup = f.backups(BackupKind::Full).remove(0);
    let backup_before = fs::read(&backup.file).unwrap();
    f.save(&source, 1);
    f.store.close(&source.session).unwrap();

    let other = f.path("other.pcbk");
    let project = f.store.create(&other, "project-other", &doc(0)).unwrap();
    f.store.close(&project.session).unwrap();

    for dest in [original, other] {
        let before = fs::read(&dest).unwrap();
        let error = f
            .store
            .restore(Path::new(&backup.file), &dest)
            .expect_err("restore must refuse an existing project");
        assert_eq!(
            serde_json::to_value(error).unwrap(),
            serde_json::json!({"reason": "exists", "actual_rev": null})
        );
        assert!(
            fs::read(&dest).unwrap() == before,
            "existing project changed"
        );
        assert!(
            fs::read(&backup.file).unwrap() == backup_before,
            "backup changed"
        );
    }
}

#[test]
fn restore_rejects_target_with_orphan_sidecars() {
    let f = Fixture::new();
    let source = f.open_with_daily_backup("original.pcbk");
    f.store.close(&source.session).unwrap();
    let backup = f.backups(BackupKind::Full).remove(0);
    let backup_before = fs::read(&backup.file).unwrap();
    for suffix in ["-journal", "-wal", "-shm"] {
        let dest = f.path(&format!("free{suffix}.pcbk"));
        let sidecar = f.path(&format!("free{suffix}.pcbk{suffix}"));
        fs::write(&sidecar, b"foreign SQLite file").unwrap();
        let error = f
            .store
            .restore(Path::new(&backup.file), &dest)
            .expect_err("restore must refuse a SQLite sidecar");
        assert_eq!(error.reason, Reason::Exists);
        assert!(!dest.exists());
        assert_eq!(fs::read(&sidecar).unwrap(), b"foreign SQLite file");
        assert!(
            fs::read(&backup.file).unwrap() == backup_before,
            "backup changed"
        );
    }
}

#[cfg(unix)]
#[test]
fn restore_rejects_dangling_symlinks() {
    let f = Fixture::new();
    let source = f.open_with_daily_backup("original.pcbk");
    f.store.close(&source.session).unwrap();
    let backup = f.backups(BackupKind::Full).remove(0);
    let missing = f.path("absent.pcbk");
    let destination_link = f.path("destination-link.pcbk");
    let orphan_destination = f.path("sidecar-link.pcbk");
    let sidecar_link = f.path("sidecar-link.pcbk-journal");
    for (dest, link) in [
        (&destination_link, &destination_link),
        (&orphan_destination, &sidecar_link),
    ] {
        std::os::unix::fs::symlink(&missing, link).unwrap();
        let error = f.store.restore(Path::new(&backup.file), dest).unwrap_err();
        assert_eq!(error.reason, Reason::Exists);
        assert_eq!(fs::read_link(link).unwrap(), missing);
        assert!(!dest.exists());
    }
    assert!(!missing.exists());
}

#[test]
fn recent_list_caps_at_ten_dedups_and_marks_missing() {
    let f = Fixture::new();
    let exists = f.path("board-11.pcbk");
    let original = f.create("board-10.pcbk");
    let copied = f
        .store
        .copy(common::copy_request(&original, &exists, &doc(1)))
        .unwrap()
        .opened;
    assert_eq!(copied.project_id, original.project_id);
    assert_ne!(copied.file_id, original.file_id);
    f.store.close(&original.session).unwrap();
    f.store.close(&copied.session).unwrap();
    fs::remove_file(&original.path).unwrap();
    for index in 0..12 {
        f.clock.set(&format!("2026-11-09T10:00:{index:02}+02:00"));
        f.store
            .recent_add(
                &f.path(&format!("board-{index}.pcbk")),
                &format!("Board {index}"),
                PROJECT_ID,
                match index {
                    10 => Some(original.file_id.as_str()),
                    11 => Some(copied.file_id.as_str()),
                    _ => None,
                },
            )
            .unwrap();
    }
    let list = f.store.recent_list().unwrap();
    assert_eq!(list.len(), 10);
    assert_eq!(list[0].name, "Board 11");
    assert!(list[0].exists);
    assert!(!list[1].exists);
    assert_eq!(list[9].name, "Board 2");
    assert_eq!(list[0].project_id, PROJECT_ID);
    assert_eq!(list[0].file_id.as_deref(), Some(copied.file_id.as_str()));
    assert_eq!(list[1].file_id.as_deref(), Some(original.file_id.as_str()));

    let duplicate = f.path("board-10.pcbk");
    f.clock.set("2026-11-09T10:01:00+02:00");
    f.store
        .recent_add(&duplicate, "Renamed board", "new-id", None)
        .unwrap();
    let list = f.store.recent_list().unwrap();
    assert_eq!(list.len(), 10);
    assert_eq!(list[0].name, "Renamed board");
    assert_eq!(list[0].project_id, "new-id");
    assert_eq!(
        list.iter()
            .filter(|item| name(&item.path) == "board-10.pcbk")
            .count(),
        1
    );
    f.store.recent_remove(&duplicate).unwrap();
    assert_eq!(f.store.recent_list().unwrap().len(), 9);
    assert!(!f.app_data.join("recent.json.tmp").exists());
    let recent_file = f.app_data.join("recent.json");
    let mut legacy = read_json(&recent_file);
    let legacy_entry = legacy[0].as_object_mut().unwrap();
    legacy_entry.remove("file_id").unwrap();
    fs::write(&recent_file, serde_json::to_vec(&legacy).unwrap()).unwrap();
    let list = f.store.recent_list().unwrap();
    assert_eq!(list.len(), 9);
    assert_eq!(list[0].name, "Board 11");
    assert!(list[0].file_id.is_none());
}

#[test]
fn corrupt_recent_json_reads_as_empty() {
    let f = Fixture::new();
    fs::create_dir_all(&f.app_data).unwrap();
    let recent_file = f.app_data.join("recent.json");
    fs::write(&recent_file, b"{broken").unwrap();
    assert!(f.store.recent_list().unwrap().is_empty());
    assert_eq!(fs::read(&recent_file).unwrap(), b"{broken");
    f.store
        .recent_add(&f.path("new.pcbk"), "New", PROJECT_ID, None)
        .unwrap();
    assert_eq!(f.store.recent_list().unwrap()[0].name, "New");
    assert!(read_json(&recent_file).is_array());
}

#[test]
fn save_backup_restore_on_long_estonian_path() {
    fn units(path: &Path) -> usize {
        path.to_str().unwrap().encode_utf16().count()
    }
    fn long_directory(root: &Path, min_length: usize) -> std::path::PathBuf {
        let mut path = root.join("Töökoja õäöü");
        while units(&path) < min_length {
            path.push("Pika nimega plaadid õäöü");
        }
        path
    }
    // The second destination also exceeds the ordinary Windows SQLite VFS path buffer.
    for min_length in [261, 1100] {
        let f = Fixture::new();
        let root = dunce::canonicalize(f.path("")).expect("resolve the temporary root's long name");
        let directory = long_directory(&root, min_length);
        fs::create_dir_all(&directory).unwrap();
        let app_data = if min_length == 261 {
            let base = root.join("Rakenduse andmed õäöü");
            let used = units(&base.join("backups").join(PROJECT_ID)) + 1;
            assert!(
                used < 241,
                "temporary root leaves no room for a 241-unit parent"
            );
            base.join("a".repeat(241 - used))
        } else {
            directory.join("Rakenduse andmed")
        };
        let store = pcbk_desktop::storage::ProjectStore::new(app_data.clone(), f.clock.clone());
        let source = long_directory(&root, 261).join("Lähteplaat õäöü.pcbk");
        let destination = directory.join("Taastatud plaat õäöü.pcbk");
        let opened = store.create(&source, PROJECT_ID, &doc(0)).unwrap();
        if min_length == 261 {
            let parent = app_data.join("backups").join(PROJECT_ID);
            assert_eq!(units(&parent), 241, "backup parent length in UTF-16 units");
            assert_eq!(
                units(&parent.join(&opened.file_id)),
                278,
                "backup child length in UTF-16 units"
            );
        }
        assert_eq!(Path::new(&opened.path), source);
        let canonical_source = fs::canonicalize(&source).unwrap();
        let file_id = Some(opened.file_id.as_str());
        store
            .recent_add(&canonical_source, "Töökoja plaat", PROJECT_ID, file_id)
            .unwrap();
        let recent = read_json(app_data.join("recent.json"));
        assert_eq!(recent[0]["path"], opened.path);
        assert_eq!(store.recent_list().unwrap()[0].path, opened.path);
        let mut bytes = Vec::new();
        image::codecs::jpeg::JpegEncoder::new(&mut bytes)
            .encode_image(&image::RgbImage::new(4, 3))
            .unwrap();
        let photo = store
            .import_photo_bytes(&opened.session, &bytes, "photo-1", "Töökoja pilt")
            .unwrap();
        let mut document: Value = serde_json::from_str(&doc(1)).unwrap();
        document["photos"] = serde_json::json!([photo]);
        store
            .save(&opened.session, 0, 1, &document.to_string(), &[])
            .unwrap();
        store.close(&opened.session).unwrap();

        let backups = store.backups(PROJECT_ID).unwrap();
        let full = backups
            .iter()
            .find(|copy| copy.kind == BackupKind::Full)
            .expect("full backup");
        let backup = Path::new(&full.file);
        assert!(units(backup) > 260 && backup.starts_with(app_data.join("backups")));
        let denied = |from: &Path, to: &Path, reason| {
            assert_eq!(store.restore(from, to).unwrap_err().reason, reason);
            assert!(!to.exists());
        };
        if min_length == 261 {
            let group = backup.parent().unwrap();
            assert_eq!((units(group.parent().unwrap()), units(group)), (241, 278));
            let neighbour = app_data.join("backups2");
            fs::create_dir(&neighbour).unwrap();
            let outside = neighbour.join("koopia.pcbk");
            fs::copy(backup, &outside).unwrap();
            for path in [&outside, &fs::canonicalize(&outside).unwrap()] {
                denied(path, &destination, Reason::Unknown);
            }
            for dir in [group, &fs::canonicalize(group).unwrap()] {
                denied(backup, &dir.join("keelatud.pcbk"), Reason::Unknown);
            }
        }
        let journal_path = directory.join("Taastatud plaat õäöü.pcbk-journal");
        fs::write(&journal_path, b"foreign journal").unwrap();
        denied(backup, &destination, Reason::Exists);
        assert_eq!(fs::read(&journal_path).unwrap(), b"foreign journal");
        fs::remove_file(journal_path).unwrap();
        let restored = store.restore(backup, &destination).unwrap();
        assert_eq!(Path::new(&restored.path), destination);
        store.close(&restored.session).unwrap();
        for path in [&source, &destination] {
            let reopened = store.open(path).unwrap();
            assert_eq!(reopened.project_id, PROJECT_ID);
            let actual: Value = serde_json::from_str(&reopened.doc_json).unwrap();
            assert_eq!(actual["rev"], 1);
            assert_eq!(actual, document);
            let response =
                store.photo_protocol(&format!("/photo/{}/photo-1?v=original", reopened.session));
            assert_eq!(response.status, 200);
            assert_eq!(response.bytes, bytes);
            store.close(&reopened.session).unwrap();
        }
    }
}

#[cfg(windows)]
#[test]
fn windows_path_alias_matches_active_session_and_recent() {
    let f = Fixture::new();
    let source = f.create("Töökoja.pcbk");
    let path = Path::new(&source.path);
    let alias = path.with_file_name("TÖÖKOJA.PCBK");
    assert!(alias.is_file());
    assert_eq!(f.store.open(&alias).unwrap_err().reason, Reason::Locked);

    f.store
        .recent_add(path, "Töökoja", PROJECT_ID, Some(&source.file_id))
        .unwrap();
    let recent_file = f.app_data.join("recent.json");
    let mut previous = read_json(&recent_file);
    previous[0]["path"] = Value::String(format!(r"\\?\{}", alias.display()));
    fs::write(&recent_file, serde_json::to_vec(&previous).unwrap()).unwrap();

    f.store
        .recent_add(path, "Töökoja uus nimi", PROJECT_ID, Some(&source.file_id))
        .unwrap();
    let list = f.store.recent_list().unwrap();
    assert_eq!(list.len(), 1, "same path must only have one recent entry");
    assert_eq!(list[0].path, source.path);
    assert_eq!(list[0].name, "Töökoja uus nimi");

    fs::write(&recent_file, serde_json::to_vec(&previous).unwrap()).unwrap();
    f.store.recent_remove(path).unwrap();
    assert!(f.store.recent_list().unwrap().is_empty());
}
