use super::*;
use crate::storage::{Clock, OpenedProjectDto, ProjectStore};
use rusqlite::{Connection, OpenFlags};
use serde_json::json;
use std::sync::{Arc, Mutex};

const PROJECT: &str = "clock-rollback";
const PHOTO_ID: &str = "photo-example";
const PNG: &[u8] = &[
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 4, 0,
    0, 0, 181, 28, 12, 2, 0, 0, 0, 11, 73, 68, 65, 84, 120, 218, 99, 100, 248, 15, 0, 1, 5, 1, 1,
    39, 24, 227, 102, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
];

struct TestClock(Mutex<DateTime<FixedOffset>>);

impl Clock for TestClock {
    fn now(&self) -> DateTime<FixedOffset> {
        *self.0.lock().unwrap()
    }
}

fn time(hm: &str) -> DateTime<FixedOffset> {
    DateTime::parse_from_rfc3339(&format!("2026-12-13T{hm}:00+02:00")).unwrap()
}

impl TestClock {
    fn set(&self, hm: &str) {
        *self.0.lock().unwrap() = time(hm);
    }
}

fn open_fixture() -> (
    tempfile::TempDir,
    Arc<TestClock>,
    ProjectStore,
    OpenedProjectDto,
) {
    let dir = tempfile::tempdir().unwrap();
    let clock = Arc::new(TestClock(Mutex::new(time("12:00"))));
    let store = ProjectStore::new(dir.path().join("app"), clock.clone());
    let source = dir.path().join("source.pcbk");
    let created = store
        .create(&source, PROJECT, &document(0).to_string())
        .unwrap();
    store.close(&created.session).unwrap();
    let opened = store.open(&source).unwrap();
    (dir, clock, store, opened)
}

fn document(rev: i64) -> Value {
    json!({"format_version": 1, "rev": rev, "name": "Board", "photos": []})
}

fn add_photo(store: &ProjectStore, session: &str, rev: i64) -> Value {
    let photo = store
        .import_photo_bytes(session, PNG, PHOTO_ID, "One pixel")
        .unwrap();
    let mut doc = document(rev);
    doc["photos"] = json!([photo]);
    store
        .save(session, rev - 1, rev, &doc.to_string(), &[])
        .unwrap();
    doc
}

fn read_db(path: &Path) -> Connection {
    Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap()
}

fn photo_original(path: &Path) -> Option<Vec<u8>> {
    read_db(path)
        .query_row(
            "SELECT bytes FROM photos WHERE id=?1 AND variant='original'",
            [PHOTO_ID],
            |row| row.get(0),
        )
        .optional()
        .unwrap()
}

fn backup_ref(store: &ProjectStore, session: &str, key: &str) -> Option<String> {
    store
        .session(session)
        .unwrap()
        .with_db(|db| {
            Ok(db
                .conn
                .query_row("SELECT value FROM meta WHERE key=?1", [key], |row| {
                    row.get(0)
                })
                .optional()?)
        })
        .unwrap()
}

fn first_full(store: &ProjectStore) -> PathBuf {
    PathBuf::from(store.backups(PROJECT).unwrap().remove(0).file)
}

fn doc_backups(store: &ProjectStore) -> Vec<(PathBuf, DocumentBackup)> {
    let mut docs: Vec<_> = store
        .backups(PROJECT)
        .unwrap()
        .into_iter()
        .filter(|backup| backup.kind == BackupKind::Doc)
        .map(|backup| {
            let path = PathBuf::from(backup.file);
            let doc = serde_json::from_slice::<DocumentBackup>(&fs::read(&path).unwrap()).unwrap();
            (path, doc)
        })
        .collect();
    docs.sort_by_key(|(_, doc)| doc.rev);
    docs
}

#[test]
fn document_backup_uses_photo_complete_base_after_clock_rollback() {
    for move_full in [false, true] {
        let (dir, clock, store, opened) = open_fixture();
        let original_full = first_full(&store);
        let backup_dir = original_full.parent().unwrap();
        assert_eq!(photo_original(&original_full), None);

        clock.set("11:01");
        let mut doc = add_photo(&store, &opened.session, 1);
        let photo_full = full_destination(backup_dir, 1, time("11:01"));
        assert_eq!(photo_original(&photo_full).as_deref(), Some(PNG));
        let expected_base = if move_full {
            fs::rename(&photo_full, dir.path().join("moved.pcbk")).unwrap();
            full_destination(backup_dir, 1, time("11:32"))
        } else {
            photo_full
        };

        clock.set("11:32");
        doc["rev"] = json!(2);
        doc["name"] = json!("Edited board");
        store
            .save(&opened.session, 1, 2, &doc.to_string(), &[])
            .unwrap();
        store.close(&opened.session).unwrap();
        let docs = doc_backups(&store);
        assert_eq!(docs.len(), 1);
        let (path, snapshot) = &docs[0];
        assert_eq!(
            snapshot.base,
            expected_base.file_name().unwrap().to_str().unwrap(),
            "wrong base after clock rollback (moved: {move_full})"
        );
        assert_eq!(photo_original(&expected_base).as_deref(), Some(PNG));
        let destination = dir.path().join("restored.pcbk");
        let restored = store.restore(path, &destination).unwrap();
        store.close(&restored.session).unwrap();
        let reopened = store.open(&destination).unwrap();
        assert_eq!(
            serde_json::from_str::<Value>(&reopened.doc_json).unwrap(),
            doc
        );
        store.close(&reopened.session).unwrap();
        assert_eq!(photo_original(&destination).as_deref(), Some(PNG));
    }
}

#[test]
fn backup_prune_keeps_new_full_after_clock_rollback() {
    let (_dir, clock, store, opened) = open_fixture();
    let original_full = first_full(&store);
    let backup_dir = original_full.parent().unwrap();
    store
        .save(&opened.session, 0, 1, &document(1).to_string(), &[])
        .unwrap();
    let docs = doc_backups(&store);
    let (old_doc, snapshot) = &docs[0];
    assert_eq!(
        snapshot.base,
        original_full.file_name().unwrap().to_str().unwrap()
    );
    for hm in ["12:01", "12:02", "12:03", "12:04"] {
        clock.set(hm);
        store.backup_full(&opened.session).unwrap();
    }

    clock.set("11:01");
    add_photo(&store, &opened.session, 2);
    let automatic = full_destination(backup_dir, 1, time("11:01"));
    let automatic_exists = automatic.is_file();
    let automatic_ref = backup_ref(&store, &opened.session, "backup_full");

    clock.set("11:02");
    store.backup_full(&opened.session).unwrap();
    let manual = full_destination(backup_dir, 1, time("11:02"));
    let manual_ref = backup_ref(&store, &opened.session, "backup_full");
    let file_name = |path: &Path| path.file_name().unwrap().to_str().unwrap().to_string();
    assert_eq!(
        (automatic_exists, manual.is_file()),
        (true, true),
        "prune removed the newly written full backups"
    );
    assert_eq!(automatic_ref, Some(file_name(&automatic)));
    assert_eq!(manual_ref, Some(file_name(&manual)));
    assert_eq!(photo_original(&manual).as_deref(), Some(PNG));
    assert!(
        old_doc.is_file(),
        "the retained document backup was removed"
    );
    assert!(
        original_full.is_file(),
        "the retained document backup lost its base"
    );
    store.close(&opened.session).unwrap();
}

#[test]
fn document_backup_resumes_within_interval_after_clock_rollback() {
    let (_dir, clock, store, opened) = open_fixture();
    let save = |session: &str, hm: &str, rev: i64| {
        clock.set(hm);
        store
            .save(session, rev - 1, rev, &document(rev).to_string(), &[])
            .unwrap();
        doc_backups(&store)
            .into_iter()
            .map(|(_, doc)| doc.rev)
            .collect::<Vec<_>>()
    };
    assert_eq!(save(&opened.session, "12:01", 1), [1]);
    assert_eq!(
        save(&opened.session, "11:01", 2),
        [1, 2],
        "clock rollback must produce a document backup immediately"
    );
    assert_eq!(save(&opened.session, "11:20", 3), [1, 2]);
    store.close(&opened.session).unwrap();

    let source = Path::new(&opened.path);
    let reopened = store.open(source).unwrap();
    assert_eq!(
        backup_ref(&store, &reopened.session, "backup_doc").as_deref(),
        Some("20261213-110100.doc.json")
    );
    assert_eq!(save(&reopened.session, "11:32", 4), [1, 2, 4]);
    store.close(&reopened.session).unwrap();
}

#[test]
fn backup_publication_does_not_replace_an_existing_file() {
    let dir = tempfile::tempdir().unwrap();
    let now = DateTime::parse_from_rfc3339("2026-11-09T08:00:00+02:00").unwrap();
    let destination = full_destination(dir.path(), 1, now);
    let pending = PendingFile::unique(&destination).unwrap();
    fs::write(pending.path(), b"new backup").unwrap();
    // Another writer can publish after this operation created its .tmp.
    fs::write(&destination, b"first backup").unwrap();
    assert!(!publish(pending, &destination, now).unwrap());
    assert_eq!(fs::read(&destination).unwrap(), b"first backup");
}

#[cfg(windows)]
#[test]
fn backup_publish_retries_transient_windows_lock() {
    use crate::storage::{JournalDto, ProjectStore, SystemClock};
    use std::{os::windows::fs::OpenOptionsExt, sync::Arc};

    let dir = tempfile::tempdir().unwrap();
    let source = dir.path().join("source.pcbk");
    let store = ProjectStore::new(dir.path().join("app-data"), Arc::new(SystemClock));
    let created = store
        .create(
            &source,
            "synthetic-project",
            r#"{"format_version":1,"rev":0}"#,
        )
        .unwrap();
    store.close(&created.session).unwrap();
    let opened = store.open(&source).unwrap();
    let old = store.backups("synthetic-project").unwrap().remove(0);
    let before = fs::read(&old.file).unwrap();
    let journal = JournalDto {
        at: old.at.clone(),
        kind: "command".into(),
        command_id: "project.rename".into(),
        request_id: None,
        source: "user".into(),
        summary: "one save".into(),
    };
    store
        .save(
            &opened.session,
            0,
            1,
            r#"{"format_version":1,"rev":1}"#,
            &[journal],
        )
        .unwrap();
    store.close(&opened.session).unwrap();

    for release_on_retry in [true, false] {
        let dest = dir.path().join(if release_on_retry {
            "transient.pcbk"
        } else {
            "persistent.pcbk"
        });
        let mut pending = PendingFile::unique(&dest).unwrap();
        fs::copy(&source, pending.path()).unwrap();
        // FILE_SHARE_READ | FILE_SHARE_WRITE deliberately withholds FILE_SHARE_DELETE.
        let mut lock = Some(
            fs::File::options()
                .read(true)
                .share_mode(3)
                .open(pending.path())
                .unwrap(),
        );
        let mut waits = Vec::new();
        let result = install_backup(&mut pending, &dest, |delay| {
            waits.push(delay.as_millis());
            if release_on_retry {
                drop(lock.take());
            }
        });
        if release_on_retry {
            result.unwrap();
            assert_eq!(waits, [20]);
            assert_eq!(fs::read(&dest).unwrap(), fs::read(&source).unwrap());
        } else {
            assert_eq!(result.unwrap_err().raw_os_error(), Some(32));
            assert_eq!(waits, [20, 40, 80]);
            assert!(!dest.exists());
        }
        drop(lock);
    }
    assert_eq!(fs::read(&old.file).unwrap(), before);
    let db = ProjectDb::open(&source).unwrap();
    let saved: (i64, i64) = db
        .conn
        .query_row(
            "SELECT rev,(SELECT COUNT(*) FROM journal) FROM document WHERE id=1",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .unwrap();
    assert_eq!(saved, (1, 1));
}
