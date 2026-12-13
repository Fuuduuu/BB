use pcbk_desktop::storage::{Clock, JournalDto, ProjectStore, Reason, SystemClock};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::{
    fs,
    panic::{catch_unwind, AssertUnwindSafe},
    path::Path,
    sync::{mpsc, Arc, Mutex},
    thread,
    time::Duration,
};

type Gate = (mpsc::Sender<()>, mpsc::Receiver<()>);
struct PausedClock(Mutex<Option<Gate>>);
impl Clock for PausedClock {
    fn now(&self) -> chrono::DateTime<chrono::FixedOffset> {
        let gate = self.0.lock().unwrap().take();
        if let Some((entered, release)) = gate {
            entered.send(()).unwrap();
            release.recv().unwrap();
        }
        SystemClock.now()
    }
}

fn test_store(path: &Path) -> ProjectStore {
    ProjectStore::new(path.join("app-data"), std::sync::Arc::new(SystemClock))
}

fn doc(rev: i64) -> String {
    json!({"format_version":1,"rev":rev,"name":"Plaat"}).to_string()
}

fn newer_doc(rev: i64) -> String {
    let mut document: Value = serde_json::from_str(&doc(rev)).unwrap();
    document["format_version"] = json!(document["format_version"].as_u64().unwrap() + 1);
    document.to_string()
}
fn entry(summary: &str) -> JournalDto {
    JournalDto {
        at: "2026-11-09T00:00:00.000Z".into(),
        kind: "command".into(),
        command_id: "project.rename".into(),
        request_id: Some("request-a".into()),
        source: "user".into(),
        summary: summary.into(),
    }
}
fn create(store: &ProjectStore, path: &Path) -> String {
    store
        .create(path, "project_caller", &doc(0))
        .unwrap()
        .session
}
#[test]
fn desktop_file_work_releases_session_table_while_busy() {
    let dir = tempfile::tempdir().unwrap();
    let clock = Arc::new(PausedClock(Mutex::new(None)));
    let store = ProjectStore::new(dir.path().join("app-data"), clock.clone());
    let a = store
        .create(&dir.path().join("a.pcbk"), "a", &doc(0))
        .unwrap()
        .session;
    let b = store
        .create(&dir.path().join("b.pcbk"), "b", &doc(0))
        .unwrap()
        .session;
    let (entered, busy) = mpsc::channel();
    let (release, paused) = mpsc::channel();
    *clock.0.lock().unwrap() = Some((entered, paused));

    let (store, a, b) = (&store, a.as_str(), b.as_str());
    thread::scope(move |scope| {
        let backup = scope.spawn(move || store.backup_full(a));
        busy.recv_timeout(Duration::from_secs(5)).unwrap();

        let (a_started, a_start) = mpsc::channel();
        let (a_done, a_result) = mpsc::channel();
        let (b_done, b_result) = mpsc::channel();
        scope.spawn(move || {
            a_started.send(()).unwrap();
            a_done.send(store.save(a, 0, 1, &doc(1), &[])).unwrap();
        });
        a_start.recv_timeout(Duration::from_secs(5)).unwrap();
        scope.spawn(move || {
            b_done.send(store.save(b, 0, 1, &doc(1), &[])).unwrap();
        });

        let b_while_busy = b_result.recv_timeout(Duration::from_secs(2));
        let a_while_busy = a_result.recv_timeout(Duration::from_millis(100));
        release.send(()).unwrap();
        backup.join().unwrap().unwrap();

        if matches!(b_while_busy, Err(mpsc::RecvTimeoutError::Timeout)) {
            b_result
                .recv_timeout(Duration::from_secs(5))
                .unwrap()
                .unwrap();
        }
        if matches!(a_while_busy, Err(mpsc::RecvTimeoutError::Timeout)) {
            a_result
                .recv_timeout(Duration::from_secs(5))
                .unwrap()
                .unwrap();
        }
        assert!(
            matches!(b_while_busy, Ok(Ok(()))),
            "B must save while A is blocked on its full backup: {b_while_busy:?}"
        );
        assert!(
            matches!(a_while_busy, Err(mpsc::RecvTimeoutError::Timeout)),
            "A's save must wait for A's backup: {a_while_busy:?}"
        );
    });
}
#[test]
fn reload_recovers_failed_close_in_same_desktop_process() {
    let dir = tempfile::tempdir().unwrap();
    let clock = Arc::new(PausedClock(Mutex::new(None)));
    let store = ProjectStore::new(dir.path().join("app-data"), clock.clone());
    let path = dir.path().join("orphaned.pcbk");
    let old = create(&store, &path);
    let poisoned_path = dir.path().join("failed-close.pcbk");
    let poisoned_project = store.create(&poisoned_path, "failed_close", &doc(0));
    let poisoned = poisoned_project.unwrap().session;
    let other_process = test_store(&dir.path().join("another-process"));
    let external_path = dir.path().join("external.pcbk");
    let external = create(&other_process, &external_path);

    // Fail an operation after it acquires the session lock, so the normal
    // close fails and leaves the database registered in the same store.
    let (clock_entered, _) = mpsc::channel();
    *clock.0.lock().unwrap() = Some((clock_entered, mpsc::channel().1));
    let save_before_close = || store.save(&poisoned, 0, 1, &doc(1), &[]);
    assert!(catch_unwind(AssertUnwindSafe(save_before_close)).is_err());
    assert_eq!(store.close(&poisoned).unwrap_err().reason, Reason::Unknown);

    // Reloading the renderer retains the Rust store in the same process.
    let reloaded = store.clone();
    let (entered, busy) = mpsc::channel();
    let (release, paused) = mpsc::channel();
    *clock.0.lock().unwrap() = Some((entered, paused));
    let (store, old_id, startup) = (&store, old.as_str(), &reloaded);
    thread::scope(move |scope| {
        let timeout = Duration::from_secs(5);
        let save = scope.spawn(move || store.save(old_id, 0, 1, &doc(1), &[]));
        busy.recv_timeout(timeout).unwrap();

        let (started, release_started) = mpsc::channel();
        let (done, release_done) = mpsc::channel();
        scope.spawn(move || {
            started.send(()).unwrap();
            done.send(startup.release_all()).unwrap();
        });
        release_started.recv_timeout(timeout).unwrap();
        let release_while_busy = release_done.recv_timeout(Duration::from_millis(100));
        release.send(()).unwrap();
        save.join().unwrap().unwrap();
        assert_eq!(
            release_while_busy.unwrap_err(),
            mpsc::RecvTimeoutError::Timeout
        );
        release_done.recv_timeout(timeout).unwrap().unwrap();
    });
    let opened = reloaded.open(&path).unwrap();
    assert_ne!(opened.session, old);
    assert_eq!(opened.doc_json, doc(1));
    assert!(reloaded.save(&old, 1, 2, &doc(2), &[]).is_err());
    reloaded.close(&opened.session).unwrap();
    let recovered = reloaded.open(&poisoned_path).unwrap();
    assert_eq!(recovered.doc_json, doc(1));
    reloaded.close(&recovered.session).unwrap();
    let locked = reloaded.open(&external_path).unwrap_err();
    assert_eq!(locked.reason, Reason::Locked);
    other_process.close(&external).unwrap();
    let opened_external = reloaded.open(&external_path).unwrap();
    reloaded.close(&opened_external.session).unwrap();
}

#[test]
fn create_open_save_roundtrip() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("board.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store
        .save(&session, 0, 3, &doc(3), &[entry("three")])
        .unwrap();
    store.close(&session).unwrap();
    let opened = store.open(&path).unwrap();
    assert_eq!(opened.project_id, "project_caller");
    assert_eq!(opened.format_version, 1);
    assert!(!opened.read_only);
    assert_eq!(
        serde_json::from_str::<Value>(&opened.doc_json).unwrap(),
        serde_json::from_str::<Value>(&doc(3)).unwrap()
    );
    assert_ne!(session, opened.session);
    store.close(&opened.session).unwrap();
    let db = Connection::open(&path).unwrap();
    assert_eq!(
        db.query_row("SELECT count(*) FROM journal", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        1
    );
    assert_eq!(
        db.query_row("SELECT request_id FROM journal", [], |r| r
            .get::<_, String>(0))
            .unwrap(),
        "request-a"
    );
}

#[test]
fn save_rejects_newer_format_and_leaves_file_unchanged() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("board.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store
        .save(&session, 0, 1, &doc(1), &[entry("accepted")])
        .unwrap();
    store.close(&session).unwrap();
    let before = fs::read(&path).unwrap();

    let opened = store.open(&path).unwrap();
    let result = store.save(&opened.session, 1, 2, &newer_doc(2), &[entry("rejected")]);
    store.close(&opened.session).unwrap();
    assert_eq!(result.unwrap_err().reason, Reason::TooNew);
    // Byte equality covers the document, metadata and journal together.
    assert!(fs::read(&path).unwrap() == before, "project file changed");
    let reopened = store.open(&path).unwrap();
    assert_eq!(reopened.doc_json, doc(1));
    store.close(&reopened.session).unwrap();
}

#[test]
fn create_rejects_newer_format() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("future.pcbk");
    let store = test_store(dir.path());
    assert_eq!(
        store
            .create(&path, "future", &newer_doc(0))
            .unwrap_err()
            .reason,
        Reason::TooNew
    );
    assert!(!path.exists(), "unsupported project was published");
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 0);
}

#[test]
fn reopening_after_close_without_save_returns_the_persisted_document_and_time() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("board.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store.save(&session, 0, 1, &doc(1), &[]).unwrap();
    store.close(&session).unwrap();
    let saved_at = "2026-11-08T12:34:00.000Z";
    Connection::open(&path)
        .unwrap()
        .execute("UPDATE document SET updated_at=?1 WHERE id=1", [saved_at])
        .unwrap();

    let opened = store.open(&path).unwrap();
    store.close(&opened.session).unwrap();
    let reopened = store.open(&path).unwrap();
    assert_ne!(reopened.session, opened.session);
    assert_eq!(reopened.doc_json, doc(1));
    assert_eq!(reopened.saved_at, saved_at);
    store.close(&reopened.session).unwrap();
}

#[test]
fn save_rejects_wrong_base_rev() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("board.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store
        .save(&session, 0, 3, &doc(3), &[entry("accepted")])
        .unwrap();
    let error = store
        .save(&session, 0, 4, &doc(4), &[entry("rejected")])
        .unwrap_err();
    assert_eq!(error.reason, Reason::StaleRev);
    assert_eq!(error.actual_rev, Some(3));
    store.close(&session).unwrap();
    let db = Connection::open(&path).unwrap();
    assert_eq!(
        db.query_row("SELECT rev FROM document", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        3
    );
    assert_eq!(
        db.query_row("SELECT count(*) FROM journal", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        1
    );
}
#[test]
fn rejects_non_project_file_without_writing() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("foreign.pcbk");
    fs::write(&path, b"not a SQLite file").unwrap();
    let before = fs::read(&path).unwrap();
    let modified = fs::metadata(&path).unwrap().modified().unwrap();
    assert_eq!(
        test_store(dir.path()).open(&path).unwrap_err().reason,
        Reason::NotProject
    );
    assert_eq!(fs::read(&path).unwrap(), before);
    assert_eq!(fs::metadata(&path).unwrap().modified().unwrap(), modified);
}
#[test]
fn rejects_sqlite_file_without_meta() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("foreign.pcbk");
    let db = Connection::open(&path).unwrap();
    db.execute_batch(
        "PRAGMA journal_mode=WAL; CREATE TABLE other(data TEXT); INSERT INTO other VALUES('keep');",
    )
    .unwrap();
    drop(db);
    let before = fs::read(&path).unwrap();
    let modified = fs::metadata(&path).unwrap().modified().unwrap();
    assert_eq!(
        test_store(dir.path()).open(&path).unwrap_err().reason,
        Reason::NotProject
    );
    assert_eq!(fs::read(&path).unwrap(), before);
    assert_eq!(fs::metadata(&path).unwrap().modified().unwrap(), modified);
}
#[test]
fn read_only_file_opens_read_only_and_save_fails() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("readonly.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store.close(&session).unwrap();
    let original = fs::metadata(&path).unwrap().permissions();
    let mut readonly = original.clone();
    readonly.set_readonly(true);
    fs::set_permissions(&path, readonly).unwrap();
    let result = store.open(&path);
    fs::set_permissions(&path, original).unwrap();
    let opened = result.unwrap();
    assert!(opened.read_only);
    assert_eq!(
        store
            .save(&opened.session, 0, 1, &doc(1), &[])
            .unwrap_err()
            .reason,
        Reason::ReadOnly
    );
    assert_eq!(
        store.save_view(&opened.session, "{}").unwrap_err().reason,
        Reason::ReadOnly
    );
    store.close(&opened.session).unwrap();
}
#[test]
fn opens_and_saves_path_with_estonian_letters_and_spaces() {
    let dir = tempfile::tempdir().unwrap();
    let folder = dir.path().join("Kasutaja õ");
    fs::create_dir(&folder).unwrap();
    let path = folder.join("Plaat õäöü (2).pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store.save(&session, 0, 1, &doc(1), &[]).unwrap();
    store.close(&session).unwrap();
    let opened = store.open(&path).unwrap();
    assert_eq!(
        serde_json::from_str::<Value>(&opened.doc_json).unwrap()["rev"],
        1
    );
    store.close(&opened.session).unwrap();
}
#[test]
fn view_save_keeps_rev() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("view.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    let view = r#"{"navigatorWidth":300,"navigatorTab":"components","contextWidth":360,"contextOpen":false}"#;
    store.save_view(&session, view).unwrap();
    store.close(&session).unwrap();
    let opened = store.open(&path).unwrap();
    assert_eq!(opened.view_json.as_deref(), Some(view));
    assert_eq!(
        serde_json::from_str::<Value>(&opened.doc_json).unwrap()["rev"],
        0
    );
    store.close(&opened.session).unwrap();
}

#[cfg(windows)]
#[test]
fn opened_path_has_no_verbatim_prefix() {
    use std::path::{Component, Prefix};

    let dir = tempfile::tempdir().unwrap();
    let filename = "Plaat õäöü (2).pcbk";
    // Resolve the parent first because the file does not exist yet.
    let path = dunce::canonicalize(dir.path()).unwrap().join(filename);
    let store = test_store(dir.path());
    let created = store.create(&path, "project_caller", &doc(0)).unwrap();
    let expected = dunce::canonicalize(&path).unwrap();
    store.close(&created.session).unwrap();
    let reopened = store.open(&dir.path().join(filename)).unwrap();
    store.close(&reopened.session).unwrap();

    for actual in [created.path, reopened.path] {
        assert!(
            matches!(Path::new(&actual).components().next(), Some(Component::Prefix(prefix)) if matches!(prefix.kind(), Prefix::Disk(_))),
            "expected a drive-letter path, got {actual}"
        );
        assert_eq!(actual, expected.to_str().unwrap());
    }
}
#[test]
fn unknown_session_is_unknown() {
    let dir = tempfile::tempdir().unwrap();
    let store = test_store(dir.path());
    assert_eq!(
        store.close("not-a-session").unwrap_err().reason,
        Reason::Unknown
    );
}

#[test]
fn journal_failure_rolls_back_document_and_all_new_entries() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("atomic.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store.close(&session).unwrap();
    let db = Connection::open(&path).unwrap();
    db.execute_batch("CREATE TRIGGER fail_journal BEFORE INSERT ON journal WHEN NEW.summary='reject' BEGIN SELECT RAISE(ABORT,'injected failure'); END;").unwrap();
    drop(db);
    let opened = store.open(&path).unwrap();
    assert_eq!(
        store
            .save(
                &opened.session,
                0,
                1,
                &doc(1),
                &[entry("first"), entry("reject")]
            )
            .unwrap_err()
            .reason,
        Reason::Unknown
    );
    store.close(&opened.session).unwrap();
    let db = Connection::open(&path).unwrap();
    assert_eq!(
        db.query_row("SELECT json FROM document", [], |r| r.get::<_, String>(0))
            .unwrap(),
        doc(0)
    );
    assert_eq!(
        db.query_row("SELECT rev FROM document", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        0
    );
    assert_eq!(
        db.query_row("SELECT count(*) FROM journal", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        0
    );
}

#[test]
fn user_confirmed_replace_still_replaces() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("replace.pcbk");
    let tmp = dir.path().join("replace.pcbk.tmp");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    store.close(&session).unwrap();
    let before = fs::read(&path).unwrap();
    let modified = fs::metadata(&path).unwrap().modified().unwrap();
    assert!(store
        .create_with_exclusive(&path, "replacement", "invalid JSON", false)
        .is_err());
    assert_eq!(fs::read(&path).unwrap(), before);
    assert_eq!(fs::metadata(&path).unwrap().modified().unwrap(), modified);
    fs::write(&tmp, b"existing temporary file").unwrap();
    let opened = store
        .create_with_exclusive(&path, "replacement", &doc(0), false)
        .unwrap();
    assert_eq!(opened.project_id, "replacement");
    assert_eq!(fs::read(&tmp).unwrap(), b"existing temporary file");
    store.close(&opened.session).unwrap();
    let reopened = store.open(&path).unwrap();
    assert_eq!(reopened.project_id, "replacement");
    store.close(&reopened.session).unwrap();
}

#[test]
fn rejects_missing_and_newer_files_without_modifying_them() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("future.pcbk");
    let store = test_store(dir.path());
    assert_eq!(store.open(&path).unwrap_err().reason, Reason::Missing);
    assert!(!path.exists());
    let session = create(&store, &path);
    store.close(&session).unwrap();
    let db = Connection::open(&path).unwrap();
    db.execute("UPDATE meta SET value='2' WHERE key='format_version'", [])
        .unwrap();
    drop(db);
    let before = fs::read(&path).unwrap();
    let modified = fs::metadata(&path).unwrap().modified().unwrap();
    assert_eq!(store.open(&path).unwrap_err().reason, Reason::TooNew);
    assert_eq!(fs::read(&path).unwrap(), before);
    assert_eq!(fs::metadata(&path).unwrap().modified().unwrap(), modified);
}

#[test]
fn file_becoming_read_only_rejects_save_and_preserves_document() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("changed.pcbk");
    let store = test_store(dir.path());
    let session = create(&store, &path);
    let original = fs::metadata(&path).unwrap().permissions();
    let mut readonly = original.clone();
    readonly.set_readonly(true);
    fs::set_permissions(&path, readonly).unwrap();
    let result = store.save(&session, 0, 1, &doc(1), &[entry("rejected")]);
    fs::set_permissions(&path, original).unwrap();
    assert_eq!(result.unwrap_err().reason, Reason::ReadOnly);
    store.close(&session).unwrap();
    let reopened = store.open(&path).unwrap();
    assert_eq!(reopened.doc_json, doc(0));
    store.close(&reopened.session).unwrap();
}

#[test]
fn unknown_storage_error_logs_numeric_code_without_path() {
    use pcbk_desktop::storage::StorageErrorDto;
    use std::{cell::RefCell, io};

    thread_local! {
        static MESSAGES: RefCell<Vec<String>> = const { RefCell::new(Vec::new()) };
    }

    struct Capture;
    impl log::Log for Capture {
        fn enabled(&self, _: &log::Metadata<'_>) -> bool {
            true
        }

        fn log(&self, record: &log::Record<'_>) {
            MESSAGES.with_borrow_mut(|messages| messages.push(record.args().to_string()));
        }

        fn flush(&self) {}
    }

    static LOGGER: Capture = Capture;
    log::set_logger(&LOGGER).unwrap();
    log::set_max_level(log::LevelFilter::Warn);

    const TEST_PATH: &str = "/projects/do-not-log.pcbk";
    const OS_CODE: i32 = 123_456;
    let sqlite_code = rusqlite::ffi::SQLITE_CONSTRAINT_PRIMARYKEY;
    let os_error = StorageErrorDto::from(io::Error::from_raw_os_error(OS_CODE));
    let sqlite_error = StorageErrorDto::from(rusqlite::Error::SqliteFailure(
        rusqlite::ffi::Error::new(sqlite_code),
        Some(format!("Could not save {TEST_PATH}")),
    ));
    let path_only_error = StorageErrorDto::from(io::Error::other(TEST_PATH));
    for error in [os_error, sqlite_error, path_only_error] {
        assert_eq!(error.reason, Reason::Unknown);
        assert_eq!(error.actual_rev, None);
    }

    let expected_os = format!("Unknown storage error: OS code {OS_CODE}");
    let expected_sqlite = format!("Unknown storage error: SQLite code {sqlite_code}");
    MESSAGES.with_borrow(|messages| {
        assert!(
            messages
                .iter()
                .all(|message| !message.contains("do-not-log.pcbk")),
            "storage diagnostics disclosed the fixture file name"
        );
        assert!(
            messages.contains(&expected_os),
            "missing numeric OS code in the storage diagnostics"
        );
        assert!(
            messages.contains(&expected_sqlite),
            "missing extended SQLite code in the storage diagnostics"
        );
    });
}
